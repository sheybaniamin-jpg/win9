#!/usr/bin/env python3
"""
Static & structural verification suite for Windows 9 Performance Edition 9.0.0 Build 9000.
Verifies:
  1. C# grammar parsing via tree-sitter-c-sharp (zero syntax errors)
  2. Strict XML parsing for all .xaml, .csproj, .props, .manifest files
  3. XAML <-> code-behind cross-checks (x:Class, event handlers, ThemeResource/StaticResource keys)
  4. Solution (.sln) and .csproj project/content reference existence
  5. Live SQLite execution of DatabaseMigrations.cs SQL schemas & indexes
  6. Assets (ICO multi-resolution, 1920x1080 wallpapers), JSON manifest, Inno Setup script
"""
import glob
import json
import os
import re
import sqlite3
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ERRORS: list[str] = []
WARNINGS: list[str] = []
STATS: dict[str, int] = {}

def err(msg: str) -> None:
    ERRORS.append(msg)
    print(f"[ERROR] {msg}")

def warn(msg: str) -> None:
    WARNINGS.append(msg)
    print(f"[WARN]  {msg}")

def check_csharp_syntax() -> None:
    import tree_sitter
    import tree_sitter_c_sharp as tscsharp

    language = tree_sitter.Language(tscsharp.language())
    parser = tree_sitter.Parser(language)

    cs_files = sorted(ROOT.glob("src/**/*.cs")) + sorted(ROOT.glob("tests/**/*.cs"))
    STATS["cs_files"] = len(cs_files)
    for path in cs_files:
        data = path.read_bytes()
        tree = parser.parse(data)
        if tree.root_node.has_error:
            # Find first error node location
            stack = [tree.root_node]
            while stack:
                node = stack.pop()
                if node.type == "ERROR" or node.is_missing:
                    row, col = node.start_point
                    snippet = data[node.start_byte:min(node.end_byte, node.start_byte + 80)].decode("utf-8", "replace")
                    err(f"C# syntax error in {path.relative_to(ROOT)}:{row + 1}:{col + 1} -> {snippet!r}")
                    break
                stack.extend(reversed(node.children))

        text = data.decode("utf-8")
        if "using System.Windows;" in text or "using System.Windows.Controls;" in text:
            err(f"Forbidden WPF namespace in WinUI 3 file: {path.relative_to(ROOT)}")

def check_xml_and_xaml() -> None:
    xml_files = (
        sorted(ROOT.glob("src/**/*.xaml"))
        + sorted(ROOT.glob("src/**/*.csproj"))
        + sorted(ROOT.glob("tests/**/*.csproj"))
        + [ROOT / "Directory.Build.props", ROOT / "src/Windows9.App/app.manifest"]
    )
    STATS["xml_files"] = len(xml_files)
    for path in xml_files:
        try:
            ET.parse(path)
        except ET.ParseError as exc:
            err(f"XML parse error in {path.relative_to(ROOT)}: {exc}")

    # Collect defined ThemeResources & StaticResources
    theme_res = (ROOT / "src/Windows9.App/Styles/ThemeResources.xaml").read_text("utf-8")
    defined_keys = set(re.findall(r'x:Key="([^"]+)"', theme_res))
    defined_keys.update({"AccentButtonStyle", "DefaultButtonStyle"})

    event_attrs = [
        "Click", "SelectionChanged", "TextChanged", "KeyDown", "PreviewKeyDown",
        "PointerPressed", "PointerMoved", "PointerReleased", "DoubleTapped",
        "RightTapped", "ItemClick", "Toggled", "ValueChanged", "Checked",
        "Unchecked", "SelectedDatesChanged", "SizeChanged"
    ]
    event_re = re.compile(r'\b(' + "|".join(event_attrs) + r')="([A-Za-z_][A-Za-z0-9_]*)"')
    res_re = re.compile(r'\{(?:ThemeResource|StaticResource)\s+([A-Za-z0-9_]+)\}')

    xaml_files = sorted(ROOT.glob("src/Windows9.App/**/*.xaml"))
    STATS["xaml_files"] = len(xaml_files)
    for xaml_path in xaml_files:
        text = xaml_path.read_text("utf-8")

        # Validate resource keys
        for res_key in res_re.findall(text):
            if res_key not in defined_keys:
                err(f"Undefined XAML resource key '{res_key}' in {xaml_path.relative_to(ROOT)}")

        class_match = re.search(r'x:Class="([^"]+)"', text)
        if not class_match:
            continue

        full_class = class_match.group(1)
        ns, cls_name = full_class.rsplit(".", 1)
        cs_path = Path(str(xaml_path) + ".cs")
        if not cs_path.exists():
            err(f"Missing code-behind {cs_path.relative_to(ROOT)} for {xaml_path.relative_to(ROOT)}")
            continue

        cs_text = cs_path.read_text("utf-8")
        if f"namespace {ns}" not in cs_text:
            err(f"Namespace mismatch: XAML x:Class={full_class} vs {cs_path.relative_to(ROOT)}")
        if f"partial class {cls_name}" not in cs_text:
            err(f"Class mismatch: XAML x:Class={full_class} vs {cs_path.relative_to(ROOT)}")

        # Verify every event handler referenced in XAML exists in code-behind
        for attr, handler in event_re.findall(text):
            if not re.search(rf'\b{re.escape(handler)}\s*\(', cs_text):
                err(f"Missing handler '{handler}' (for {attr}) in {cs_path.relative_to(ROOT)}")

def check_solution_and_references() -> None:
    sln_text = (ROOT / "Windows9Performance.sln").read_text("utf-8")
    proj_paths = re.findall(r'Project\("\{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC\}"\)\s*=\s*"[^"]+",\s*"([^"]+)"', sln_text)
    STATS["sln_projects"] = len(proj_paths)
    for rel in proj_paths:
        p = ROOT / rel.replace("\\", "/")
        if not p.exists():
            err(f"Solution project missing: {rel}")

    for csproj in sorted(ROOT.glob("src/**/*.csproj")) + sorted(ROOT.glob("tests/**/*.csproj")):
        tree = ET.parse(csproj)
        for elem in tree.getroot().iter():
            tag = elem.tag.split("}")[-1]
            if tag == "ProjectReference":
                inc = elem.attrib.get("Include", "").replace("\\", "/")
                target = (csproj.parent / inc).resolve()
                if not target.exists():
                    err(f"Broken ProjectReference '{inc}' in {csproj.relative_to(ROOT)}")
            elif tag == "Content":
                inc = elem.attrib.get("Include", "").replace("\\", "/")
                if inc:
                    matches = glob.glob(str((csproj.parent / inc)))
                    if not matches:
                        err(f"Content Include '{inc}' matched 0 files in {csproj.relative_to(ROOT)}")
            elif tag == "ApplicationIcon":
                inc = (elem.text or "").replace("\\", "/")
                if inc and not (csproj.parent / inc).resolve().exists():
                    err(f"ApplicationIcon missing '{inc}' in {csproj.relative_to(ROOT)}")

def check_sqlite_migrations() -> None:
    mig_text = (ROOT / "src/Windows9.Core/Services/Database/DatabaseMigrations.cs").read_text("utf-8")
    sql_blocks = re.findall(r'"""(.*?)"""', mig_text, flags=re.S)
    if len(sql_blocks) < 2:
        err(f"Expected >= 2 SQL migration blocks in DatabaseMigrations.cs, found {len(sql_blocks)}")
        return

    conn = sqlite3.connect(":memory:")
    try:
        for idx, sql in enumerate(sql_blocks, 1):
            conn.executescript(sql)
            conn.execute(
                "INSERT INTO SchemaMigrations (Version, Name, AppliedUtc) VALUES (?, ?, ?)",
                (idx, f"Migration{idx}", "2026-11-28T00:00:00Z"),
            )
        conn.commit()
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
        expected_tables = {
            "SchemaMigrations", "Preferences", "DesktopItems", "Applications",
            "CalendarEvents", "RecentFiles", "UpdateHistory", "Alarms"
        }
        missing = expected_tables - tables
        if missing:
            err(f"SQLite migrations missing tables: {sorted(missing)}")
        STATS["sqlite_tables"] = len(tables)

        # Verify SettingsService upsert queries run cleanly
        conn.execute(
            "INSERT INTO Preferences (Key, ValueJson, UpdatedUtc) VALUES (?, ?, ?) "
            "ON CONFLICT(Key) DO UPDATE SET ValueJson = excluded.ValueJson, UpdatedUtc = excluded.UpdatedUtc;",
            ("user_preferences_v1", '{"Theme":0,"Language":0}', "2026-11-28T00:00:00Z"),
        )
        conn.execute(
            "INSERT INTO Alarms (Id, Label, AlarmTime, IsEnabled, LastTriggeredDate) VALUES (?, ?, ?, ?, ?)",
            ("a1", "Morning", "08:00", 1, None),
        )
        conn.commit()
    except Exception as exc:
        err(f"Live SQLite migration execution failed: {exc}")
    finally:
        conn.close()

def check_assets_manifest_installer() -> None:
    from PIL import Image

    ico_path = ROOT / "assets/icon/windows9.ico"
    if not ico_path.exists():
        err("Missing assets/icon/windows9.ico")
    else:
        with Image.open(ico_path) as im:
            sizes = im.info.get("sizes", set())
            STATS["ico_sizes"] = len(sizes)
            if len(sizes) < 5:
                err(f"windows9.ico has too few resolutions: {sizes}")

    for wall in ["win9-horizon-dark.png", "win9-horizon-light.png", "win9-slate-minimal.png"]:
        wp = ROOT / "assets/wallpapers" / wall
        if not wp.exists():
            err(f"Missing wallpaper {wall}")
        else:
            with Image.open(wp) as im:
                if im.size != (1920, 1080):
                    err(f"Wallpaper {wall} unexpected size {im.size}")

    manifest_path = ROOT / "releases/update-manifest.example.json"
    manifest = json.loads(manifest_path.read_text("utf-8"))
    for field in [
        "product", "version", "build", "architecture", "releaseDate",
        "minimumSupportedVersion", "downloadUrl", "sha256", "releaseNotesUrl"
    ]:
        if field not in manifest:
            err(f"Manifest missing required field: {field}")
    if manifest.get("product") != "Windows 9 Performance Edition" or manifest.get("version") != "9.0.0" or manifest.get("build") != 9000:
        err("Manifest product identity does not match Windows 9 Performance Edition 9.0.0 Build 9000")

    iss_text = (ROOT / "installer/Windows9Performance.iss").read_text("utf-8")
    for required in [
        'MyAppName "Windows 9 Performance Edition"',
        'MyAppVersion "9.0.0"',
        'MyAppBuild "9000"',
        'OutputBaseFilename=Windows9-Performance-Setup-x64',
        'PrivilegesRequired=lowest',
        'ArchitecturesAllowed=x64compatible'
    ]:
        if required not in iss_text:
            err(f"Inno Setup script missing required directive: {required}")

def main() -> int:
    check_csharp_syntax()
    check_xml_and_xaml()
    check_solution_and_references()
    check_sqlite_migrations()
    check_assets_manifest_installer()

    print("\n=== Validation Summary ===")
    for k, v in STATS.items():
        print(f"  {k}: {v}")
    print(f"  warnings: {len(WARNINGS)}")
    print(f"  errors:   {len(ERRORS)}")
    return 1 if ERRORS else 0

if __name__ == "__main__":
    sys.exit(main())
