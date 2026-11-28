using Microsoft.Data.Sqlite;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;

namespace Windows9.Core.Services.Database;

public sealed class SqliteDatabaseService : IDatabaseService
{
    private readonly SemaphoreSlim _initLock = new(1, 1);
    private bool _initialized;

    public string DatabasePath { get; }

    public SqliteDatabaseService(string? customDatabasePath = null)
    {
        DatabasePath = string.IsNullOrWhiteSpace(customDatabasePath)
            ? ProductInfo.DatabasePath
            : customDatabasePath;
    }

    public SqliteConnection CreateConnection()
    {
        var dir = Path.GetDirectoryName(DatabasePath);
        if (!string.IsNullOrEmpty(dir))
        {
            Directory.CreateDirectory(dir);
        }

        var builder = new SqliteConnectionStringBuilder
        {
            DataSource = DatabasePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            Cache = SqliteCacheMode.Shared
        };
        return new SqliteConnection(builder.ConnectionString);
    }

    public async Task InitializeAsync(CancellationToken cancellationToken = default)
    {
        if (_initialized) return;

        await _initLock.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            if (_initialized) return;

            await using var conn = CreateConnection();
            await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

            await ExecuteNonQueryAsync(conn, "PRAGMA journal_mode=WAL;", cancellationToken).ConfigureAwait(false);
            await ExecuteNonQueryAsync(conn, "PRAGMA foreign_keys=ON;", cancellationToken).ConfigureAwait(false);
            await ExecuteNonQueryAsync(conn, "PRAGMA busy_timeout=5000;", cancellationToken).ConfigureAwait(false);

            await ExecuteNonQueryAsync(
                conn,
                """
                CREATE TABLE IF NOT EXISTS SchemaMigrations (
                    Version INTEGER PRIMARY KEY,
                    Name TEXT NOT NULL,
                    AppliedUtc TEXT NOT NULL
                );
                """,
                cancellationToken).ConfigureAwait(false);

            var currentVersion = await GetCurrentVersionInternalAsync(conn, cancellationToken).ConfigureAwait(false);

            foreach (var migration in DatabaseMigrations.All.OrderBy(m => m.Version))
            {
                if (migration.Version <= currentVersion)
                {
                    continue;
                }

                await using var tx = (SqliteTransaction)await conn.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
                try
                {
                    await using (var cmd = conn.CreateCommand())
                    {
                        cmd.Transaction = tx;
                        cmd.CommandText = migration.Sql;
                        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
                    }

                    await using (var rec = conn.CreateCommand())
                    {
                        rec.Transaction = tx;
                        rec.CommandText = "INSERT INTO SchemaMigrations (Version, Name, AppliedUtc) VALUES ($v, $n, $t);";
                        rec.Parameters.AddWithValue("$v", migration.Version);
                        rec.Parameters.AddWithValue("$n", migration.Name);
                        rec.Parameters.AddWithValue("$t", DateTimeOffset.UtcNow.ToString("O"));
                        await rec.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
                    }

                    await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
                }
                catch
                {
                    await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
                    throw;
                }
            }

            _initialized = true;
        }
        finally
        {
            _initLock.Release();
        }
    }

    public async Task<int> GetSchemaVersionAsync(CancellationToken cancellationToken = default)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        return await GetCurrentVersionInternalAsync(conn, cancellationToken).ConfigureAwait(false);
    }

    public async Task<string> CreateBackupAsync(string destinationPath, CancellationToken cancellationToken = default)
    {
        await InitializeAsync(cancellationToken).ConfigureAwait(false);

        var dir = Path.GetDirectoryName(destinationPath);
        if (!string.IsNullOrEmpty(dir))
        {
            Directory.CreateDirectory(dir);
        }

        await using var source = CreateConnection();
        await source.OpenAsync(cancellationToken).ConfigureAwait(false);

        var destBuilder = new SqliteConnectionStringBuilder
        {
            DataSource = destinationPath,
            Mode = SqliteOpenMode.ReadWriteCreate
        };
        await using var destination = new SqliteConnection(destBuilder.ConnectionString);
        await destination.OpenAsync(cancellationToken).ConfigureAwait(false);

        source.BackupDatabase(destination);
        return destinationPath;
    }

    public async Task RestoreFromBackupAsync(string backupFilePath, CancellationToken cancellationToken = default)
    {
        if (!File.Exists(backupFilePath))
        {
            throw new FileNotFoundException("Backup database file not found.", backupFilePath);
        }

        // Verify the backup is a readable SQLite database before replacing current data
        var srcBuilder = new SqliteConnectionStringBuilder
        {
            DataSource = backupFilePath,
            Mode = SqliteOpenMode.ReadOnly
        };

        await using var backupConn = new SqliteConnection(srcBuilder.ConnectionString);
        await backupConn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using (var checkCmd = backupConn.CreateCommand())
        {
            checkCmd.CommandText = "PRAGMA integrity_check;";
            var integrity = Convert.ToString(await checkCmd.ExecuteScalarAsync(cancellationToken).ConfigureAwait(false));
            if (!string.Equals(integrity, "ok", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidDataException($"SQLite backup integrity check failed: {integrity}");
            }
        }

        await using var targetConn = CreateConnection();
        await targetConn.OpenAsync(cancellationToken).ConfigureAwait(false);
        backupConn.BackupDatabase(targetConn);

        _initialized = false;
        await InitializeAsync(cancellationToken).ConfigureAwait(false);
    }

    private static async Task<int> GetCurrentVersionInternalAsync(SqliteConnection conn, CancellationToken ct)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT COALESCE(MAX(Version), 0) FROM SchemaMigrations;";
        var scalar = await cmd.ExecuteScalarAsync(ct).ConfigureAwait(false);
        return Convert.ToInt32(scalar);
    }

    private static async Task ExecuteNonQueryAsync(SqliteConnection conn, string sql, CancellationToken ct)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        await cmd.ExecuteNonQueryAsync(ct).ConfigureAwait(false);
    }
}
