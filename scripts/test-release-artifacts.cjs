const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const { canonicalReleaseHtml } = require('./release-equivalence.cjs');

test('release embeds the validated model and offline license, without the source checkpoint',()=>{
  const html=read('dist/index.html'),bundle=JSON.parse(html.match(/,ASSETS=(\{[^\r\n]+\});/)[1]);
  const assets=bundle.dependencies['yoloe-26n'].assets;
  assert.deepEqual(Object.keys(assets).sort(),['license','model']);
  const model=zlib.gunzipSync(Buffer.from(assets.model.base64,'base64'));
  assert.equal(model.length,6756087);
  assert.equal(crypto.createHash('sha256').update(model).digest('hex'),'d33ebb16c8cb03ef4b5e1888e759b96b4e0366769287f003798c3c1c75db41ba');
  const license=zlib.gunzipSync(Buffer.from(assets.license.base64,'base64')).toString('utf8');
  assert.equal(license.trim(), read('licenses/bundled/LICENSES.txt').trim(), 'Help and the model asset must carry the same notices');
  assert.doesNotMatch(license.split('\n', 1)[0], /\d+\.\d+\.\d+/, 'Model notices should not hard-code the app version');
  assert.ok(license.includes(read('LICENSE').trim()));assert.ok(license.includes(read('LICENSE-MIT').trim()));
  assert.match(html,/<a href="https:\/\/github.com\/ttomohisa\/htmlapps-image-counter-ex"[^>]+data-i18n="appSource"/);
});

test('Cloudflare serves only the offline CPU build within 25 decimal MB',()=>{
  const site=path.join(root,'cloudflare-dist');
  assert.deepEqual(fs.readdirSync(site),['index.html']);
  const html=fs.readFileSync(path.join(site,'index.html'));
  assert.ok(html.length<=25000000);
  assert.ok(html.equals(fs.readFileSync(path.join(root,'dist/index.html'))));
  const manifest=JSON.parse(read('dist/dependency-manifest.json'));
  assert.deepEqual(manifest.dependencies.map(d=>d.id),['ort-wasm','yoloe-26n']);
  assert.match(read('.github/workflows/preview.yml'),/path: cloudflare-dist\//);
  assert.equal(JSON.parse(read('wrangler.preview.jsonc')).assets.directory,'./cloudflare-dist');
});

test('checked-in root release matches the fresh readable build', () => {
  const alias = canonicalReleaseHtml(read('image-counter.html'), {requireRevision: true});
  const fresh = read('dist/index.html');
  if (process.env.GITHUB_ACTIONS === 'true') {
    assert.ok(fresh.includes(`data-revision="${process.env.GITHUB_SHA}"`), 'CI must build from the checked-out commit');
  }
  assert.ok(alias === canonicalReleaseHtml(fresh), 'image-counter.html is stale; commit the source, rebuild and commit the regenerated alias');
});

test('self-extract payload restores the exact fresh readable bytes', () => {
  const match = read('dist/index.self-extract.html').match(/<script id="self-extract-payload" type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/);
  assert.ok(match, 'self-extract payload must exist');
  assert.deepEqual(zlib.gunzipSync(Buffer.from(match[1], 'base64')), fs.readFileSync(path.join(root, 'dist/index.html')));
});

test('release normalization cannot hide stale runtime, config or assets', () => {
  const html = read('dist/index.html');
  const baseline = canonicalReleaseHtml(html);
  const timestampOnly = html.replace(/"generatedAtUtc":"[^"]+"/, '"generatedAtUtc":"2000-01-01T00:00:00Z"');
  assert.equal(canonicalReleaseHtml(timestampOnly), baseline);
  for (const [before, after] of [['cameraGeneration', 'staleCameraGeneration'], ['"slug":"image-counter"', '"slug":"stale-counter"'], ['ASSETS={', 'ASSETS={"stale":true,']]) {
    assert.ok(html.includes(before), `negative fixture marker must exist: ${before}`);
    assert.notEqual(canonicalReleaseHtml(html.replace(before, after)), baseline);
  }
});

function releaseFixture({content='same local runtime bytes '.repeat(20),level=9}={}){
  const bytes=Buffer.from(content),stored=zlib.gzipSync(bytes,{level});
  const manifest={schemaVersion:2,generatedAtUtc:'2026-10-22T00:00:00Z',dependencies:[{
    id:'runtime',package:'example-runtime',version:'1.0.0',assets:[{
      key:'main',path:'runtime.js',mime:'text/javascript',compression:'gzip',bytes:bytes.length,
      storedBytes:stored.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')
    }]
  }]};
  const assets={schemaVersion:2,dependencies:{runtime:{package:'example-runtime',version:'1.0.0',assets:{main:{
    mime:'text/javascript',compression:'gzip',originalBytes:bytes.length,storedBytes:stored.length,base64:stored.toString('base64')
  }}}}};
  return{manifest,assets,html:()=>`<script>const APP_CONFIG={"slug":"fixture"},BUILD_MANIFEST=${JSON.stringify(manifest)},ASSETS=${JSON.stringify(assets)};\nrunApplication();</script>`};
}

test('only matching Help and viewer source links can vary between source and alias commits', () => {
  const repo = 'https://github.com/ttomohisa/htmlapps-image-counter-ex';
  const fixture = releaseFixture().html();
  function build(revision) {
    const url = revision ? `${repo}/tree/${revision}` : repo;
    const link = `<a data-bk-source href="${url}" target="_blank">${url}</a>`;
    return `<div data-bk-info data-built="2026-10-22 00:00 UTC" data-revision="${revision}">${link}</div>${fixture}${link}`;
  }
  const tracked = html => canonicalReleaseHtml(html, {requireRevision: true});
  const a = 'a'.repeat(40), b = 'b'.repeat(40);
  assert.equal(tracked(build(a)), tracked(build(b)));
  assert.equal(tracked(build(a)), canonicalReleaseHtml(build('')), 'local builds may lack Git metadata');
  assert.throws(() => tracked(build('')), /revision/);
  assert.throws(() => tracked(build('not-a-commit')), /revision/);
  assert.throws(() => tracked(build('0'.repeat(40))), /revision/);
  assert.throws(() => tracked(build(a).replace(/ data-revision="[^"]+"/, '')), /revision/);
  assert.throws(() => tracked(build(a).replace('/tree/' + a, '/tree/' + b)), /source/);
  assert.throws(() => tracked(build(a).replace(a + '</a>', b + '</a>')), /source/);
  assert.throws(() => tracked(build(a).replace(/<a data-bk-source[^>]+>[^<]+<\/a>$/, '')), /source/);
  assert.notEqual(tracked(build(a) + `<a href="${repo}/tree/${a}">`), tracked(build(a) + `<a href="${repo}/tree/${b}">`));
});

test('different valid gzip representations of the same asset are equivalent',()=>{
  const first=releaseFixture({level:0}),second=releaseFixture({level:9});
  second.manifest.generatedAtUtc='2026-10-23T01:02:03Z';
  assert.notEqual(first.assets.dependencies.runtime.assets.main.base64,second.assets.dependencies.runtime.assets.main.base64);
  assert.equal(canonicalReleaseHtml(first.html()),canonicalReleaseHtml(second.html()));
});
test('changed decoded bytes remain stale even with consistent lengths and hashes',()=>{
  const first=releaseFixture(),second=releaseFixture({content:'changed local runtime bytes '.repeat(20)});
  assert.notEqual(canonicalReleaseHtml(first.html()),canonicalReleaseHtml(second.html()));
});
for(const [name,alter] of [
  ['corrupted gzip',f=>{const a=f.assets.dependencies.runtime.assets.main,b=Buffer.from(a.base64,'base64');b[b.length-8]^=1;a.base64=b.toString('base64')}],
  ['incorrect hash',f=>f.manifest.dependencies[0].assets[0].sha256='0'.repeat(64)],
  ['incorrect bundle stored length',f=>f.assets.dependencies.runtime.assets.main.storedBytes++],
  ['incorrect manifest stored length',f=>f.manifest.dependencies[0].assets[0].storedBytes++],
  ['incorrect decoded length',f=>{f.assets.dependencies.runtime.assets.main.originalBytes++;f.manifest.dependencies[0].assets[0].bytes++}],
  ['mismatched original length',f=>f.assets.dependencies.runtime.assets.main.originalBytes++],
  ['mismatched package version',f=>f.assets.dependencies.runtime.version='2.0.0'],
  ['missing bundle dependency',f=>delete f.assets.dependencies.runtime],
  ['mismatched compression',f=>f.assets.dependencies.runtime.assets.main.compression='none'],
  ['mismatched MIME',f=>f.assets.dependencies.runtime.assets.main.mime='application/wasm'],
  ['missing bundle asset',f=>delete f.assets.dependencies.runtime.assets.main],
  ['duplicate manifest asset',f=>f.manifest.dependencies[0].assets.push({...f.manifest.dependencies[0].assets[0]})],
  ['invalid base64',f=>f.assets.dependencies.runtime.assets.main.base64+='!']
])test(`release comparison rejects ${name}`,()=>{
  const fixture=releaseFixture();alter(fixture);assert.throws(()=>canonicalReleaseHtml(fixture.html()));
});
test('release comparison retains unknown properties and meaningful metadata',()=>{
  const baseline=canonicalReleaseHtml(releaseFixture().html());
  for(const alter of [
    f=>f.manifest.auditTag='changed',f=>f.manifest.dependencies[0].license='changed',
    f=>f.manifest.dependencies[0].assets[0].path='other.js',f=>f.assets.extra='changed',
    f=>f.assets.dependencies.runtime.extra='changed',f=>f.assets.dependencies.runtime.assets.main.extra='changed'
  ]){const fixture=releaseFixture();alter(fixture);assert.notEqual(canonicalReleaseHtml(fixture.html()),baseline)}
  const fixture=releaseFixture();
  assert.notEqual(canonicalReleaseHtml(fixture.html().replace('runApplication();','oldApplication();')),baseline);
  assert.notEqual(canonicalReleaseHtml(fixture.html().replace('"slug":"fixture"','"slug":"other"')),baseline);
});
test('uncompressed assets retain compression metadata and receive the same integrity checks',()=>{
  const fixture=releaseFixture(),asset=fixture.assets.dependencies.runtime.assets.main,entry=fixture.manifest.dependencies[0].assets[0],
    bytes=zlib.gunzipSync(Buffer.from(asset.base64,'base64'));
  asset.base64=bytes.toString('base64');asset.compression=entry.compression='none';asset.storedBytes=entry.storedBytes=bytes.length;
  assert.notEqual(canonicalReleaseHtml(fixture.html()),canonicalReleaseHtml(releaseFixture().html()),'Compression changes must remain visible');
  bytes[0]^=1;asset.base64=bytes.toString('base64');
  assert.throws(()=>canonicalReleaseHtml(fixture.html()),/SHA-256/);
});
