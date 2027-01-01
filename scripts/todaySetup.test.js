
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {todayRelease,ecosystem} from '../src/todayRelease.js';
import {formatText,t} from '../src/i18n.js';
import {findPagePath,getCanonicalUrl} from '../src/pageMetadata.js';
import {todayGuideMessages} from '../src/todayGuideCopy.js';

test('public Android release metadata is consistent',()=>{
  assert.equal(todayRelease.version,'1.45');
  assert.equal(todayRelease.bytes,117825301);
  assert.equal(todayRelease.sha256,'adab0755a447c8c334d0106a41cb39d3c0b1753f5cd015f7485b8494a');
  assert.equal(todayRelease.apk,'https://github.com/Wildsens/wildsen-today/releases/download/v1.45/Wildsen-Today-1.45.apk');
  assert.equal(todayRelease.release,'https://github.com/Wildsens/wildsen-today/releases/tag/v1.45');
  for(const lang of ['en','uk','ru']){
    assert.match(formatText('today current version',{version:todayRelease.version},lang),/1\.45/);
    assert.match(formatText('setup Android install',{version:todayRelease.version},lang),/1\.45/);
    assert.match(t('today English updated',lang),/40/);
    assert.match(t('today English updated',lang),/365/);
  }
});
test('plugin installation asset lists and same-PC guide use official destinations',()=>{
  assert.deepEqual(ecosystem.timer.files.map(f=>f.name),['main.js','manifest.json','styles.css']);
  assert.deepEqual(ecosystem.wallpaper.files.map(f=>f.name),['main.js','manifest.json']);
  assert.equal(ecosystem.timer.folder,'.obsidian/plugins/wildsen-activity-timer/');
  assert.equal(ecosystem.wallpaper.folder,'.obsidian/plugins/wildsen-wallpaper-sync/');
  assert.equal(ecosystem.hud,'https://steamcommunity.com/sharedfiles/filedetails/?id=3861554113');
  for(const lang of ['en','uk','ru']){
    assert.match(t('setup HUD pair 1',lang),/Pair wallpaper with local code/);
    assert.match(t('setup HUD pair 2',lang),/Pair local Obsidian/);
    assert.match(t('setup HUD pair 3',lang),/Send to Obsidian/);
    assert.match(t('setup HUD pair 4',lang),/Pair wallpaper/);
    assert.match(t('setup HUD pair 4',lang),/Connect/);
    assert.match(t('setup HUD privacy',lang),/127\.0\.0\.1:17841/);
  }
});
test('setup route and all new translation entries are defined',()=>{
  assert.equal(findPagePath('/wildsen-today/setup/'),'/wildsen-today/setup');
  assert.equal(getCanonicalUrl('/wildsen-today/setup/'),'https://wildsens.github.io/My_best_work/wildsen-today/setup/');
  for(const [key,[uk,ru]] of Object.entries(todayGuideMessages)){
    assert.ok(uk.trim()&&ru.trim(),key);
    assert.equal(t(key,'uk'),uk);
    assert.equal(t(key,'ru'),ru);
    assert.notEqual(t(key,'en'),key);
  }
});
