"""API Endpoints for Laboratory & Company Master Settings."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.lab_setting import LabSetting
from app.schemas.lab_setting import LabSettingOut, LabSettingUpdate
from app.core.security import get_current_admin

router = APIRouter()


def get_or_create_settings(db: Session) -> LabSetting:
    """Retrieve existing laboratory settings or create default initial profile."""
    setting = db.query(LabSetting).first()
    if not setting:
        setting = LabSetting(
            company_name="TDC Medical Laboratory",
            short_name="TDC",
            tagline="Clinical Diagnostic Laboratory",
            address="Thonniyakavu, N. Paravur, Ernakulam, Kerala",
            phone="0484-2445566, 9447112233",
            telephone="0484-2445566",
            mobile="9447112233",
            email="tdclab@gmail.com",
            license_no="KL/M/1234/2020",
            registration_no="KL/M/1234/2020",
            report_header_text="TDC Medical Laboratory • Clinical Diagnostics",
            report_footer_text="Computer Generated Diagnostic Report. Please correlate clinically.",
            google_drive_folder="TDC_Medical_Laboratory_Backups",
            google_drive_enabled=False,
            retention_daily_days=30,
            retention_quarterly_count=4,
            retention_auto_prune=True,
            daily_backup_time="20:00",
            daily_backup_auto_prompt=True,
        )
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.get("", response_model=LabSettingOut)
def get_lab_settings(db: Session = Depends(get_db)):
    """Fetch current laboratory master profile and settings."""
    return get_or_create_settings(db)


@router.put("", response_model=LabSettingOut)
def update_lab_settings(data: LabSettingUpdate, db: Session = Depends(get_db), _admin: bool = Depends(get_current_admin)):
    """Update laboratory branding, letterhead info, and storage configurations."""
    setting = get_or_create_settings(db)

    update_dict = data.model_dump(exclude_unset=True)
    for field, val in update_dict.items():
        if val is not None:
            setattr(setting, field, val)

    db.commit()
    db.refresh(setting)
    return setting


@router.post("/verify-folder")
def verify_folder_path(folder_path: str, _admin: bool = Depends(get_current_admin)):
    """Test if a local or Google Drive folder path exists and is writable."""
    import os
    import tempfile

    if not folder_path or not folder_path.strip():
        return {"valid": False, "message": "Folder path cannot be empty."}

    path = folder_path.strip()
    try:
        if not os.path.exists(path):
            os.makedirs(path, exist_ok=True)

        # Test write permission
        test_file = os.path.join(path, f".betterlab_write_test_{os.getpid()}")
        with open(test_file, "w") as f:
            f.write("OK")
        os.remove(test_file)

        return {
            "valid": True,
            "message": f"Path verified and writable: {path}",
            "absolute_path": os.path.abspath(path),
        }
    except Exception as e:
        return {
            "valid": False,
            "message": f"Cannot write to path: {str(e)}",
        }


@router.post("/google-drive-auth")
def google_drive_auth(
    email: str,
    action: str = "connect",
    db: Session = Depends(get_db),
    _admin: bool = Depends(get_current_admin),
):
    """Connect or disconnect Google Drive account."""
    setting = get_or_create_settings(db)
    if action == "disconnect":
        setting.google_drive_enabled = False
        setting.google_drive_auth_email = ""
        db.commit()
        db.refresh(setting)
        return {
            "success": True,
            "message": "Google Drive disconnected.",
            "setting": setting,
        }
    
    clean_email = email.strip()
    if not clean_email or "@" not in clean_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid Google Account email is required."
        )

    setting.google_drive_enabled = True
    setting.google_drive_auth_email = clean_email
    db.commit()
    db.refresh(setting)
    return {
        "success": True,
        "message": f"Successfully authenticated Google Drive account for {clean_email}.",
        "setting": setting,
    }


def get_system_drives():
    """Detect available logical drives instantly without hanging."""
    import os
    drives = []
    if os.name == "nt":
        try:
            import ctypes
            bitmask = ctypes.windll.kernel32.GetLogicalDrives()
            for i in range(26):
                if (bitmask >> i) & 1:
                    drives.append(f"{chr(65+i)}:\\")
        except Exception:
            for letter in ["C", "D", "E", "F", "G", "H"]:
                d = f"{letter}:\\"
                if os.path.exists(d):
                    drives.append(d)
    else:
        drives.append("/")
    return drives or ["C:\\"]


@router.get("/list-folders")
def list_system_folders(path: Optional[str] = None, _admin: bool = Depends(get_current_admin)):
    """List subfolders and drives for folder selection in Settings."""
    import os
    drives = get_system_drives()

    if not path or not path.strip():
        target_path = drives[0] if drives else "C:\\"
    else:
        target_path = path.strip()

    # Handle drive root e.g. "C:" -> "C:\"
    if os.name == "nt" and len(target_path) == 2 and target_path[1] == ":":
        target_path += "\\"

    norm_path = os.path.abspath(target_path)
    if not os.path.exists(norm_path):
        norm_path = drives[0] if drives else os.getcwd()

    parent_path = os.path.dirname(norm_path.rstrip(os.sep))
    if parent_path and len(parent_path) == 2 and parent_path[1] == ":":
        parent_path += "\\"

    folders = []
    try:
        with os.scandir(norm_path) as it:
            for entry in it:
                try:
                    if entry.is_dir(follow_symlinks=False) and not entry.name.startswith(("$", ".")):
                        folders.append({
                            "name": entry.name,
                            "path": entry.path,
                        })
                except (PermissionError, OSError):
                    continue
    except (PermissionError, OSError):
        pass

    folders.sort(key=lambda x: x["name"].lower())

    return {
        "current_path": norm_path,
        "parent_path": parent_path if parent_path and parent_path != norm_path else None,
        "drives": drives,
        "folders": folders,
    }


@router.post("/create-folder")
def create_system_folder(path: str = Query(...), _admin: bool = Depends(get_current_admin)):
    """Create a new folder at the specified path."""
    import os
    clean_path = path.strip()
    if not clean_path:
        raise HTTPException(status_code=400, detail="Path cannot be empty.")
    try:
        os.makedirs(clean_path, exist_ok=True)
        return {"success": True, "path": os.path.abspath(clean_path)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Cannot create folder: {str(e)}")


@router.post("/browse-folder-native")
def open_native_folder_dialog(initial_path: Optional[str] = None, _admin: bool = Depends(get_current_admin)):
    """Open Windows modern Explorer IFileOpenDialog directly on host machine via PowerShell STA."""
    import os
    import subprocess

    if os.name != "nt":
        return {"selected_path": None, "error": "Native folder browser is only supported on Windows."}

    init_dir = (initial_path or "").strip().replace("'", "''").replace("\\", "\\\\")

    ps_script = f"""
try {{
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class ModernFolderPicker {{
    [ComImport]
    [Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")]
    private class FileOpenDialog {{ }}

    [ComImport]
    [Guid("42f84136-2f13-40e9-b5c4-72210db20755")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IFileOpenDialog {{
        [PreserveSig] int Show(IntPtr hwndOwner);
        [PreserveSig] int SetFileTypes(uint cFileTypes, IntPtr rgFilterSpec);
        [PreserveSig] int SetFileTypeIndex(uint iFileType);
        [PreserveSig] int GetFileTypeIndex(out uint piFileType);
        [PreserveSig] int Advise(IntPtr pfde, out uint pdwCookie);
        [PreserveSig] int Unadvise(uint dwCookie);
        [PreserveSig] int SetOptions(uint fos);
        [PreserveSig] int GetOptions(out uint pfos);
        [PreserveSig] int SetDefaultFolder([MarshalAs(UnmanagedType.Interface)] IShellItem psi);
        [PreserveSig] int SetFolder([MarshalAs(UnmanagedType.Interface)] IShellItem psi);
        [PreserveSig] int GetResult(out IntPtr ppsi);
        [PreserveSig] int AddPlace([MarshalAs(UnmanagedType.Interface)] IShellItem psi, uint fdap);
        [PreserveSig] int SetDefaultExtension([MarshalAs(UnmanagedType.LPWStr)] string pszDefaultExtension);
        [PreserveSig] int Close(int hr);
        [PreserveSig] int SetClientGuid(ref Guid guid);
        [PreserveSig] int ClearClientGuid();
        [PreserveSig] int SetSelectedItem([MarshalAs(UnmanagedType.Interface)] IShellItem psi);
    }}

    [ComImport]
    [Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellItem {{
        [PreserveSig] int BindToHandler(IntPtr pbc, ref Guid bhid, ref Guid riid, out IntPtr ppv);
        [PreserveSig] int GetParent(out IntPtr ppsi);
        [PreserveSig] int GetDisplayName(uint sigdnName, out IntPtr ppszName);
        [PreserveSig] int GetAttributes(uint sfgaoMask, out uint psfgaoAttribs);
        [PreserveSig] int Compare(IntPtr psi, uint hint, out int piOrder);
    }}

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    private static extern void SHCreateItemFromParsingName(
        [MarshalAs(UnmanagedType.LPWStr)] string pszPath,
        IntPtr pbc,
        ref Guid riid,
        [MarshalAs(UnmanagedType.Interface)] out IShellItem ppv
    );

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    public static string PickFolder(string initialDirectory) {{
        IFileOpenDialog dialog = (IFileOpenDialog)new FileOpenDialog();
        
        uint FOS_PICKFOLDERS = 0x00000020;
        uint FOS_FORCEFILESYSTEM = 0x00000040;
        
        dialog.SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM);

        if (!string.IsNullOrEmpty(initialDirectory)) {{
            try {{
                Guid shellItemGuid = typeof(IShellItem).GUID;
                IShellItem initialItem = null;
                SHCreateItemFromParsingName(initialDirectory, IntPtr.Zero, ref shellItemGuid, out initialItem);
                if (initialItem != null) {{
                    dialog.SetFolder(initialItem);
                }}
            }} catch {{
            }}
        }}

        IntPtr hwndOwner = GetForegroundWindow();
        int hr = dialog.Show(hwndOwner);
        if (hr == 0) {{
            IntPtr ppsi = IntPtr.Zero;
            dialog.GetResult(out ppsi);
            if (ppsi != IntPtr.Zero) {{
                IShellItem item = (IShellItem)Marshal.GetTypedObjectForIUnknown(ppsi, typeof(IShellItem));
                IntPtr ppszName = IntPtr.Zero;
                item.GetDisplayName(0x80004600 /* SIGDN_FILESYSPATH */, out ppszName);
                string path = Marshal.PtrToStringUni(ppszName);
                Marshal.FreeCoTaskMem(ppszName);
                Marshal.Release(ppsi);
                return path;
            }}
        }}
        return null;
    }}
}}
"@ -ErrorAction Stop

    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $res = [ModernFolderPicker]::PickFolder('{init_dir}')
    if ($res) {{
        Write-Output $res
    }}
}} catch {{
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Select Backup Storage Folder"
    $dialog.ShowNewFolderButton = $true
    if ('{init_dir}' -and (Test-Path '{init_dir}')) {{
        $dialog.SelectedPath = '{init_dir}'
    }}
    if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{
        [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
        Write-Output $dialog.SelectedPath
    }}
}}
"""

    try:
        proc = subprocess.run(
            ["powershell", "-Sta", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps_script],
            capture_output=True,
            text=True,
            timeout=120
        )
        output = proc.stdout.strip()
        if output and os.path.exists(output):
            return {"selected_path": os.path.normpath(output)}
        return {"selected_path": None}
    except Exception as e:
        return {"selected_path": None, "error": str(e)}


