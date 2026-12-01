use std::env;
use std::path::PathBuf;
use std::process::Command;

fn find_rc_exe() -> Option<PathBuf> {
    if let Ok(path) = env::var("RC_EXE") {
        let p = PathBuf::from(path);
        if p.exists() {
            return Some(p);
        }
    }
    let kits_root = PathBuf::from(r"C:\Program Files (x86)\Windows Kits\10\bin");
    if let Ok(entries) = std::fs::read_dir(&kits_root) {
        let mut versions: Vec<PathBuf> = entries
            .filter_map(|e| e.ok().map(|x| x.path()))
            .filter(|p| p.is_dir())
            .collect();
        versions.sort();
        for dir in versions.into_iter().rev() {
            let candidate = dir.join("x64").join("rc.exe");
            if candidate.exists() {
                return Some(candidate);
            }
        }
    }
    None
}

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let repo_root = manifest_dir.parent().unwrap().parent().unwrap();
    let ico_path = repo_root.join("assets").join("icons").join("Search.ico");
    println!("cargo:rerun-if-changed={}", ico_path.display());
    println!("cargo:rerun-if-changed=app.manifest");

    if let Some(rc) = find_rc_exe() {
        let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());
        let rc_file = out_dir.join("brex.rc");
        let res_file = out_dir.join("brex.res");
        let app_manifest = manifest_dir.join("app.manifest");
        let ico_escaped = ico_path.to_string_lossy().replace('\\', "\\\\");
        let manifest_escaped = app_manifest.to_string_lossy().replace('\\', "\\\\");

        let rc_content = format!(
            "1 ICON \"{ico_escaped}\"\n1 24 \"{manifest_escaped}\"\n"
        );
        std::fs::write(&rc_file, rc_content).unwrap();

        let status = Command::new(rc)
            .arg("/nologo")
            .arg("/fo")
            .arg(&res_file)
            .arg(&rc_file)
            .status();

        if let Ok(s) = status {
            if s.success() && res_file.exists() {
                println!("cargo:rustc-link-arg-bins={}", res_file.display());
            }
        }
    }
}
