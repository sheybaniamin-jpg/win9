using Microsoft.Data.Sqlite;

namespace Windows9.Core.Interfaces;

public interface IDatabaseService
{
    string DatabasePath { get; }
    Task InitializeAsync(CancellationToken cancellationToken = default);
    Task<int> GetSchemaVersionAsync(CancellationToken cancellationToken = default);
    SqliteConnection CreateConnection();
    Task<string> CreateBackupAsync(string destinationPath, CancellationToken cancellationToken = default);
    Task RestoreFromBackupAsync(string backupFilePath, CancellationToken cancellationToken = default);
}
