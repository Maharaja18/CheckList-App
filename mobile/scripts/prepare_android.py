from pathlib import Path
import shutil
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
ANDROID = ROOT / "android"
NATIVE = ROOT / "native-android" / "java" / "com" / "sitechecklist" / "app"


def prepare(android_root, native_root):
    manifest = android_root / "app" / "src" / "main" / "AndroidManifest.xml"
    package = android_root / "app" / "src" / "main" / "java" / "com" / "sitechecklist" / "app"
    if not manifest.is_file():
        raise SystemExit("Capacitor Android project is missing. Run `npx cap add android` first.")
    if not (native_root / "FileSaverPlugin.java").is_file() or not (native_root / "MainActivity.java").is_file():
        raise SystemExit("Required native Android source files are missing.")

    package.mkdir(parents=True, exist_ok=True)
    shutil.copy2(native_root / "FileSaverPlugin.java", package / "FileSaverPlugin.java")
    shutil.copy2(native_root / "MainActivity.java", package / "MainActivity.java")

    source = manifest.read_text(encoding="utf-8")
    if "<application" not in source:
        raise SystemExit("Android manifest has no application element to configure.")
    if "android:usesCleartextTraffic" not in source:
        source = source.replace(
            "<application",
            '<application android:usesCleartextTraffic="true"',
            1,
        )
    camera_queries = """    <queries>
        <intent>
            <action android:name="android.media.action.IMAGE_CAPTURE" />
        </intent>
    </queries>

"""
    if "android.media.action.IMAGE_CAPTURE" not in source:
        source = source.replace("    <application", camera_queries + "    <application", 1)
    ET.fromstring(source)
    manifest.write_text(source, encoding="utf-8")


def main():
    prepare(ANDROID, NATIVE)


if __name__ == "__main__":
    main()
