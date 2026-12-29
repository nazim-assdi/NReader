const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();

function readBase64Parts(prefix, count) {
  let encoded = '';
  for (let index = 1; index <= count; index += 1) {
    const partPath = path.join(root, 'assets', `${prefix}-${index}.b64`);
    if (!fs.existsSync(partPath)) {
      throw new Error(`Missing icon source part: ${partPath}`);
    }
    encoded += fs.readFileSync(partPath, 'utf8').trim();
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length < 5000 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) {
    throw new Error(`Icon source ${prefix} is not a valid PNG. Check its base64 parts.`);
  }
  return bytes;
}

function prepareWebAssets() {
  const icon = readBase64Parts('nreader-icon', 4);
  const publicDir = path.join(root, 'public');
  fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'nreader-icon.png'), icon);
  console.log('Prepared transparent NReader web icon.');
}

function walk(dir) {
  const output = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) output.push(...walk(fullPath));
    else output.push(fullPath);
  }
  return output;
}

function ensureAttribute(tag, name, value) {
  const expression = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\s*=`);
  if (expression.test(tag)) {
    return tag.replace(new RegExp(`(\\b${name}\\s*=\\s*")[^"]*(")`), `$1${value}$2`);
  }
  return tag.replace(/>$/, ` ${name}="${value}">`);
}

function configureAndroid() {
  const androidDir = path.join(root, 'android');
  const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
  if (!fs.existsSync(manifestPath)) throw new Error('Android project is missing. Run npx cap add android first.');

  const icon = readBase64Parts('nreader-icon', 4);
  const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');

  const densityDirs = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
  for (const density of densityDirs) {
    const dir = path.join(resDir, density);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'ic_launcher.png'), icon);
    fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), icon);
  }

  const drawableDir = path.join(resDir, 'drawable-nodpi');
  fs.mkdirSync(drawableDir, { recursive: true });
  fs.writeFileSync(path.join(drawableDir, 'nreader_launcher_legacy.png'), icon);

  const foregroundXml = `<?xml version="1.0" encoding="utf-8"?>\\n<inset xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@drawable/nreader_launcher_legacy" android:inset="17%" />\\n`;
  const drawableXmlDir = path.join(resDir, 'drawable');
  fs.mkdirSync(drawableXmlDir, { recursive: true });
  fs.writeFileSync(path.join(drawableXmlDir, 'nreader_launcher_foreground.xml'), foregroundXml);

  const valuesDir = path.join(resDir, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  const colorsPath = path.join(valuesDir, 'colors.xml');
  let colors = fs.existsSync(colorsPath) ? fs.readFileSync(colorsPath, 'utf8') : '<resources>\\n</resources>\\n';
  if (!colors.includes('name="nreader_launcher_background"')) {
    colors = colors.replace('</resources>', '    <color name="nreader_launcher_background">#102F52</color>\\n</resources>');
  }
  fs.writeFileSync(colorsPath, colors);

  const adaptiveDir = path.join(resDir, 'mipmap-anydpi-v26');
  fs.mkdirSync(adaptiveDir, { recursive: true });
  const adaptiveIcon = `<?xml version="1.0" encoding="utf-8"?>\\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\\n    <background android:drawable="@color/nreader_launcher_background" />\\n    <foreground android:drawable="@drawable/nreader_launcher_foreground" />\\n</adaptive-icon>\\n`;
  fs.writeFileSync(path.join(adaptiveDir, 'ic_launcher.xml'), adaptiveIcon);
  fs.writeFileSync(path.join(adaptiveDir, 'ic_launcher_round.xml'), adaptiveIcon);

  const stringsPath = path.join(valuesDir, 'strings.xml');
  if (fs.existsSync(stringsPath)) {
    let strings = fs.readFileSync(stringsPath, 'utf8');
    if (/<string name="app_name">[\\s\\S]*?<\\/string>/.test(strings)) {
      strings = strings.replace(/<string name="app_name">[\\s\\S]*?<\\/string>/, '<string name="app_name">NReader</string>');
    } else {
      strings = strings.replace('</resources>', '    <string name="app_name">NReader</string>\\n</resources>');
    }
    fs.writeFileSync(stringsPath, strings);
  }

  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const applicationMatch = manifest.match(/<application\b[^>]*>/);
  if (applicationMatch) {
    let applicationTag = applicationMatch[0];
    applicationTag = ensureAttribute(applicationTag, 'android:icon', '@mipmap/ic_launcher');
    applicationTag = ensureAttribute(applicationTag, 'android:roundIcon', '@mipmap/ic_launcher_round');
    manifest = manifest.replace(applicationMatch[0], applicationTag);
  }

  const activityRegex = /<activity\b([^>]*android:name="[^"]*MainActivity"[^>]*)>([\s\S]*?)<\/activity>/m;
  const activityMatch = manifest.match(activityRegex);
  if (!activityMatch) throw new Error('Could not find the MainActivity in AndroidManifest.xml.');

  let activityOpen = `<activity${activityMatch[1]}>`;
  activityOpen = ensureAttribute(activityOpen, 'android:exported', 'true');
  activityOpen = ensureAttribute(activityOpen, 'android:launchMode', 'singleTask');

  const mimeTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'application/csv',
    'text/plain',
    'text/markdown',
    'text/x-markdown',
  ];

  const filters = [
    { action: 'android.intent.action.VIEW', label: 'NReader' },
    { action: 'android.intent.action.SEND' },
    { action: 'android.intent.action.SEND_MULTIPLE' },
  ].map(({ action, label }) => {
    const labelAttribute = label ? ` android:label="${label}"` : '';
    const data = mimeTypes.map((mime) => `        <data android:mimeType="${mime}" />`).join('\\n');
    return `    <intent-filter${labelAttribute}>\\n        <action android:name="${action}" />\\n        <category android:name="android.intent.category.DEFAULT" />\\n${action.endsWith('.VIEW') ? '        <category android:name="android.intent.category.BROWSABLE" />\\n' : ''}${data}\\n    </intent-filter>`;
  }).join('\\n');

  let activityBody = activityMatch[2];
  if (!activityBody.includes('NREADER_FILE_ASSOCIATIONS')) {
    activityBody += `\\n            <!-- NREADER_FILE_ASSOCIATIONS -->\\n${filters}\\n`;
  }
  manifest = manifest.replace(activityRegex, `${activityOpen}${activityBody}</activity>`);
  fs.writeFileSync(manifestPath, manifest);

  const javaRoot = path.join(androidDir, 'app', 'src', 'main', 'java');
  const mainActivityPath = walk(javaRoot).find((file) => file.endsWith('MainActivity.java'));
  if (!mainActivityPath) throw new Error('Could not find MainActivity.java in the generated Android project.');

  let mainActivity = fs.readFileSync(mainActivityPath, 'utf8');
  if (!mainActivity.includes('registerPlugin(NReaderFilesPlugin.class)')) {
      if (!mainActivity.includes('import android.os.Bundle;')) {
      mainActivity = mainActivity.replace(/(package [^;]+;)/, '$1\\n\\nimport android.os.Bundle;');
    }
    if (/protected void onCreate\(Bundle savedInstanceState\)/.test(mainActivity)) {
      mainActivity = mainActivity.replace(
        /(protected void onCreate\(Bundle savedInstanceState\)\s*\{)/,
        '$1\\n        registerPlugin(NReaderFilesPlugin.class);'
      );
    } else {
      const classPattern = /(public class MainActivity extends BridgeActivity\s*\{)/;
      if (!classPattern.test(mainActivity)) throw new Error('MainActivity.java has an unexpected structure.');
      mainActivity = mainActivity.replace(classPattern, `$1\\n    @Override\\n    protected void onCreate(Bundle savedInstanceState) {\\n        registerPlugin(NReaderFilesPlugin.class);\\n        super.onCreate(savedInstanceState);\\n    }\\n`);
    }
    fs.writeFileSync(mainActivityPath, mainActivity);
  }

  const packageName = mainActivity.match(/package\s+([\w.]+);/)?.[1];
  if (!packageName) throw new Error('Could not determine the Android package name.');

  const pluginDir = path.dirname(mainActivityPath);
  const pluginSource = `package ${packageName};

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

@CapacitorPlugin(name = "NReaderFiles")
public class NReaderFilesPlugin extends Plugin {
    private static final String FILE_EVENT = "fileReceived";
    private static final String ERROR_EVENT = "fileError";
    private static final int MAX_FILE_BYTES = 64 * 1024 * 1024;

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null) return;

        // Read content:// streams off the Android UI thread.
        execute(() -> {
            try {
                JSObject file = readIncomingFile(intent);
                if (file != null) {
                    // Retain the event until the web app registers its listener.
                    notifyListeners(FILE_EVENT, file, true);
                }
            } catch (Exception error) {
                JSObject payload = new JSObject();
                payload.put("message", "NReader could not open this file: " + error.getMessage());
                notifyListeners(ERROR_EVENT, payload, true);
            }
        });
    }

    private JSObject readIncomingFile(Intent intent) throws Exception {
        String action = intent.getAction();
        if (!Intent.ACTION_VIEW.equals(action)
                && !Intent.ACTION_SEND.equals(action)
                && !Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            return null;
        }

        Uri uri = intent.getData();
        if (uri == null && intent.getClipData() != null && intent.getClipData().getItemCount() > 0) {
            uri = intent.getClipData().getItemAt(0).getUri();
        }
        if (uri == null) {
            Object stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (stream instanceof Uri) uri = (Uri) stream;
        }
        if (uri == null) return null;

        String name = queryDisplayName(uri);
        if (name == null || name.trim().isEmpty()) {
            String segment = uri.getLastPathSegment();
            name = (segment == null || segment.trim().isEmpty()) ? "Imported document" : Uri.decode(segment);
        }

        String mimeType = getContext().getContentResolver().getType(uri);
        if (mimeType == null || mimeType.trim().isEmpty()) mimeType = intent.getType();

        try (InputStream input = getContext().getContentResolver().openInputStream(uri);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) throw new IllegalStateException("The file provider did not return a readable stream.");
            byte[] buffer = new byte[16 * 1024];
            int count;
            int total = 0;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > MAX_FILE_BYTES) {
                    throw new IllegalArgumentException("Files larger than 64 MB are not supported yet.");
                }
                output.write(buffer, 0, count);
            }

            JSObject result = new JSObject();
            result.put("name", name);
            result.put("mimeType", mimeType == null ? "application/octet-stream" : mimeType);
            result.put("size", total);
            result.put("dataBase64", Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP));
            return result;
        }
    }

    private String queryDisplayName(Uri uri) {
        Cursor cursor = null;
        try {
            cursor = getContext().getContentResolver().query(
                uri,
                new String[] { OpenableColumns.DISPLAY_NAME },
                null,
                null,
                null
            );
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) return cursor.getString(index);
            }
        } catch (Exception ignored) {
            // Some file providers do not expose display-name metadata.
        } finally {
            if (cursor != null) cursor.close();
        }
        return null;
    }
}
`;
  fs.writeFileSync(path.join(pluginDir, 'NReaderFilesPlugin.java'), pluginSource);
  console.log('Configured NReader launcher icon, file associations and native file receiver.');
}

const mode = process.argv[2];
if (mode === 'prepare') prepareWebAssets();
else if (mode === 'android') configureAndroid();
else throw new Error('Usage: node scripts/configure-android.cjs prepare|android');
