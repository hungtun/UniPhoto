//! In-app update installer (std + the OS's own tools, no extra crates).
//!
//! Before this existed the "Update" button only opened the download URL in the
//! browser: the browser saved a .dmg/.exe and nothing else happened, and on
//! macOS the quarantine flag set by the browser made the unsigned app fail
//! Gatekeeper on first launch.
//!
//! Flow:
//! 1. Download the release asset with the system `curl` (ships with macOS and
//!    Windows 10 1803+). Files fetched this way carry no quarantine /
//!    Mark-of-the-Web, so the new build opens without a Gatekeeper prompt.
//!    Progress is emitted to the webview as `update-progress` events.
//! 2. macOS: mount the .dmg (or unpack the .zip), swap the running .app bundle
//!    in place, relaunch it and quit. If the bundle's folder is not writable
//!    (or macOS App Translocation is active) the .dmg is opened in Finder for a
//!    manual drag instead.
//!    Windows: launch the installer (.exe NSIS / .msi) and quit so it can
//!    replace the files.
//!
//! Only assets under this repository's GitHub release download path are
//! accepted, so the webview can never make the app fetch and execute
//! arbitrary files.

use serde::Serialize;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const RELEASE_DOWNLOAD_PREFIX: &str = "https://github.com/hungtun/UniPhoto/releases/download/";
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(30 * 60);
const PROGRESS_INTERVAL: Duration = Duration::from_millis(180);

#[derive(Clone, Serialize)]
struct UpdateProgress {
    downloaded: u64,
    total: Option<u64>,
}

#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
#[allow(dead_code)] // each variant is only produced on some platforms
pub enum InstallOutcome {
    /// New version is in place; the app quits and relaunches itself.
    Restarting,
    /// The platform installer is running; the app quits so it can finish.
    InstallerLaunched,
    /// Automatic swap was not possible; the installer image was opened.
    OpenedManually,
}

fn allowed_extensions() -> &'static [&'static str] {
    if cfg!(target_os = "windows") {
        &["exe", "msi"]
    } else {
        &["dmg", "zip"]
    }
}

/// Returns the asset file name when `url` is a release asset of this repo.
fn validate_asset_url(url: &str) -> Result<String, String> {
    let rest = url
        .strip_prefix(RELEASE_DOWNLOAD_PREFIX)
        .ok_or_else(|| "update URL is not a UniPhoto release asset".to_string())?;
    let mut parts = rest.split('/');
    let tag = parts.next().unwrap_or_default();
    let name = parts.next().unwrap_or_default();
    if parts.next().is_some() || tag.is_empty() || name.is_empty() {
        return Err("unexpected release asset URL shape".into());
    }
    let safe = |s: &str| {
        s.chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
            && !s.contains("..")
    };
    if !safe(tag) || !safe(name) || !name.starts_with("UniPhoto_") {
        return Err("unexpected characters in release asset URL".into());
    }
    let ext = Path::new(name)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    if !allowed_extensions().contains(&ext.as_str()) {
        return Err(format!("unsupported installer type: .{ext}"));
    }
    Ok(name.to_string())
}

fn curl_program() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Some(root) = std::env::var_os("SystemRoot") {
            let p = PathBuf::from(root).join("System32").join("curl.exe");
            if p.is_file() {
                return p;
            }
        }
        PathBuf::from("curl.exe")
    }
    #[cfg(not(target_os = "windows"))]
    {
        PathBuf::from("/usr/bin/curl")
    }
}

fn hide_console(cmd: &mut Command) -> &mut Command {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

fn download(app: &AppHandle, url: &str, dest: &Path, total: Option<u64>) -> Result<(), String> {
    let mut cmd = Command::new(curl_program());
    cmd.args(["-fsSL", "--retry", "2", "--connect-timeout", "20", "-o"])
        .arg(dest)
        .arg(url)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    let mut child = hide_console(&mut cmd)
        .spawn()
        .map_err(|e| format!("could not start download: {e}"))?;

    let started = Instant::now();
    loop {
        let downloaded = fs::metadata(dest).map(|m| m.len()).unwrap_or(0);
        let _ = app.emit("update-progress", UpdateProgress { downloaded, total });

        match child.try_wait() {
            Ok(Some(status)) => {
                if status.success() {
                    let size = fs::metadata(dest).map(|m| m.len()).unwrap_or(0);
                    let _ = app.emit("update-progress", UpdateProgress { downloaded: size, total });
                    if size == 0 {
                        return Err("downloaded file is empty".into());
                    }
                    return Ok(());
                }
                let mut err = String::new();
                if let Some(mut stderr) = child.stderr.take() {
                    let _ = stderr.read_to_string(&mut err);
                }
                return Err(format!("download failed: {}", err.trim()));
            }
            Ok(None) => {}
            Err(e) => return Err(format!("download failed: {e}")),
        }
        if started.elapsed() > DOWNLOAD_TIMEOUT {
            let _ = child.kill();
            return Err("download timed out".into());
        }
        std::thread::sleep(PROGRESS_INTERVAL);
    }
}

/// Quit shortly after the command returns so the webview receives the result.
fn exit_soon(app: &AppHandle) {
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(700));
        handle.exit(0);
    });
}

#[cfg(target_os = "macos")]
fn run_ok(cmd: &mut Command, what: &str) -> Result<(), String> {
    let out = cmd
        .stdin(Stdio::null())
        .output()
        .map_err(|e| format!("{what}: {e}"))?;
    if out.status.success() {
        Ok(())
    } else {
        Err(format!("{what}: {}", String::from_utf8_lossy(&out.stderr).trim()))
    }
}

#[cfg(target_os = "macos")]
fn current_app_bundle() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    exe.ancestors()
        .find(|p| p.extension().and_then(|e| e.to_str()) == Some("app"))
        .map(Path::to_path_buf)
}

#[cfg(target_os = "macos")]
fn dir_is_writable(dir: &Path) -> bool {
    let probe = dir.join(".uniphoto-update-probe");
    match fs::File::create(&probe) {
        Ok(_) => {
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

#[cfg(target_os = "macos")]
fn find_app_in(dir: &Path) -> Option<PathBuf> {
    fs::read_dir(dir).ok()?.flatten().map(|e| e.path()).find(|p| {
        p.extension().and_then(|e| e.to_str()) == Some("app") && p.is_dir()
    })
}

#[cfg(target_os = "macos")]
fn install_platform(app: &AppHandle, artifact: &Path, work: &Path) -> Result<InstallOutcome, String> {
    let open_manually = || -> Result<InstallOutcome, String> {
        run_ok(Command::new("/usr/bin/open").arg(artifact), "open installer")?;
        Ok(InstallOutcome::OpenedManually)
    };

    let Some(bundle) = current_app_bundle() else {
        return open_manually();
    };
    let Some(parent) = bundle.parent().map(Path::to_path_buf) else {
        return open_manually();
    };
    // Translocated (run straight from Downloads/a disk image) or read-only
    // location: we cannot replace ourselves, let the user drag it.
    if bundle.to_string_lossy().contains("/AppTranslocation/") || !dir_is_writable(&parent) {
        return open_manually();
    }

    // 1) Stage the new bundle.
    let staged_root = work.join("staged");
    let _ = fs::remove_dir_all(&staged_root);
    fs::create_dir_all(&staged_root).map_err(|e| format!("prepare update: {e}"))?;
    let is_dmg = artifact.extension().and_then(|e| e.to_str()) == Some("dmg");
    if is_dmg {
        let mount = work.join("mnt");
        let _ = fs::create_dir_all(&mount);
        run_ok(
            Command::new("/usr/bin/hdiutil")
                .args(["attach", "-nobrowse", "-readonly", "-noautoopen", "-mountpoint"])
                .arg(&mount)
                .arg(artifact),
            "mount update image",
        )?;
        let copied = match find_app_in(&mount) {
            Some(src) => run_ok(
                Command::new("/usr/bin/ditto")
                    .arg(&src)
                    .arg(staged_root.join(src.file_name().unwrap_or_default())),
                "copy new version",
            ),
            None => Err("no .app inside the update image".into()),
        };
        let _ = Command::new("/usr/bin/hdiutil")
            .args(["detach", "-force"])
            .arg(&mount)
            .output();
        copied?;
    } else {
        run_ok(
            Command::new("/usr/bin/ditto")
                .args(["-x", "-k"])
                .arg(artifact)
                .arg(&staged_root),
            "unpack update",
        )?;
    }
    let staged_app = find_app_in(&staged_root).ok_or("no .app in the update")?;
    let _ = Command::new("/usr/bin/xattr")
        .args(["-dr", "com.apple.quarantine"])
        .arg(&staged_app)
        .output();

    // 2) Swap: move the running bundle aside, copy the new one into its place,
    //    roll back if anything fails. The running process keeps working from
    //    the moved bundle until it quits.
    let backup = parent.join(".UniPhoto.app.previous");
    let _ = fs::remove_dir_all(&backup);
    fs::rename(&bundle, &backup).map_err(|e| format!("replace app: {e}"))?;
    if let Err(e) = run_ok(
        Command::new("/usr/bin/ditto").arg(&staged_app).arg(&bundle),
        "install new version",
    ) {
        let _ = fs::remove_dir_all(&bundle);
        let _ = fs::rename(&backup, &bundle);
        return Err(e);
    }

    // 3) Relaunch once this process (and its backend sidecar) has exited,
    //    then drop the previous bundle and the downloaded files.
    let pid = std::process::id().to_string();
    Command::new("/bin/sh")
        .arg("-c")
        .arg(
            "while /bin/kill -0 \"$1\" 2>/dev/null; do /bin/sleep 0.2; done; \
             /usr/bin/open \"$2\"; /bin/rm -rf \"$3\" \"$4\"",
        )
        .arg("sh")
        .arg(&pid)
        .arg(&bundle)
        .arg(&backup)
        .arg(work)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("schedule relaunch: {e}"))?;

    exit_soon(app);
    Ok(InstallOutcome::Restarting)
}

#[cfg(target_os = "windows")]
fn install_platform(app: &AppHandle, artifact: &Path, _work: &Path) -> Result<InstallOutcome, String> {
    let is_msi = artifact
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("msi"))
        .unwrap_or(false);
    let spawned = if is_msi {
        Command::new("msiexec").arg("/i").arg(artifact).spawn()
    } else {
        Command::new(artifact).spawn()
    };
    spawned.map_err(|e| format!("launch installer: {e}"))?;
    exit_soon(app);
    Ok(InstallOutcome::InstallerLaunched)
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn install_platform(_app: &AppHandle, _artifact: &Path, _work: &Path) -> Result<InstallOutcome, String> {
    Err("automatic updates are not supported on this platform".into())
}

fn install_blocking(app: AppHandle, url: String, total_bytes: Option<u64>) -> Result<InstallOutcome, String> {
    let file_name = validate_asset_url(&url)?;
    let work = std::env::temp_dir().join("uniphoto-update");
    let _ = fs::remove_dir_all(&work);
    fs::create_dir_all(&work).map_err(|e| format!("prepare update: {e}"))?;
    let artifact = work.join(&file_name);
    download(&app, &url, &artifact, total_bytes.filter(|t| *t > 0))?;
    install_platform(&app, &artifact, &work)
}

#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    url: String,
    total_bytes: Option<u64>,
) -> Result<InstallOutcome, String> {
    tauri::async_runtime::spawn_blocking(move || install_blocking(app, url, total_bytes))
        .await
        .map_err(|e| format!("update task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::validate_asset_url;

    #[test]
    fn accepts_only_this_repos_release_assets() {
        let ext = if cfg!(target_os = "windows") { "exe" } else { "dmg" };
        let good = format!(
            "https://github.com/hungtun/UniPhoto/releases/download/v0.3.2/UniPhoto_0.3.2_x.{ext}"
        );
        assert_eq!(validate_asset_url(&good).unwrap(), format!("UniPhoto_0.3.2_x.{ext}"));

        for bad in [
            "https://evil.example/UniPhoto_0.3.2_aarch64.dmg".to_string(),
            "https://github.com/someone/UniPhoto/releases/download/v1/UniPhoto_1.dmg".to_string(),
            format!("https://github.com/hungtun/UniPhoto/releases/download/v1/../x/UniPhoto_1.{ext}"),
            format!("https://github.com/hungtun/UniPhoto/releases/download/v1/Other_1.{ext}"),
            "https://github.com/hungtun/UniPhoto/releases/download/v1/UniPhoto_1.sh".to_string(),
        ] {
            assert!(validate_asset_url(&bad).is_err(), "should reject {bad}");
        }
    }
}
