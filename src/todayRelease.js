
export const todayRelease = Object.freeze({
  version: '1.45',
  bytes: 117825301,
  sha256: 'adab0755a447c8c334d0106a41cb39d3c0b1753f5cd015f7485b8494a',
  release: 'https://github.com/Wildsens/wildsen-today/releases/tag/v1.45',
  apk: 'https://github.com/Wildsens/wildsen-today/releases/download/v1.45/Wildsen-Today-1.45.apk',
  minAndroid: '8+',
});
const base = 'https://github.com/Wildsens/';
function plugin(repo, folder, files) {
  const url = base + repo;
  return Object.freeze({ docs: url, release: url + '/releases/latest',
    issues: url + '/issues', folder: '.obsidian/plugins/' + folder + '/',
    files: Object.freeze(files.map(name=>Object.freeze({ name, href:url + '/releases/latest/download/' + name }))) });
}
export const ecosystem = Object.freeze({
  android: Object.freeze({ issues: base + 'wildsen-today/issues' }),
  timer: plugin('wildsen-activity-timer','wildsen-activity-timer',['main.js','manifest.json','styles.css']),
  wallpaper: plugin('wildsen-wallpaper-sync','wildsen-wallpaper-sync',['main.js','manifest.json']),
  hud: 'https://steamcommunity.com/sharedfiles/filedetails/?id=3861554113',
});
