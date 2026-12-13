const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let source=fs.readFileSync(process.env.IMAGE_COUNTER_HTML||path.join(__dirname,'../src/index.template.html'),'utf8');
if(source.includes('id="self-extract-payload"'))source=require('node:zlib').gunzipSync(Buffer.from(source.match(/<script id="self-extract-payload" type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/)[1],'base64')).toString();
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
// Header fixture for validation only; browser tests use a real 640px PNG snapshot.
function fixedReference(){const b=Buffer.from(png.split(',')[1],'base64');b.writeUInt32BE(640,16);b.writeUInt32BE(640,20);return{version:1,sourceName:'reference.jpg',dataUrl:'data:image/png;base64,'+b.toString('base64'),examples:[{x:.1,y:.2,w:.2,h:.3}]};}
test('fixed reference survives draft normalization, viewer export/import and original photo removal',()=>{
  const c=setup(),p=project();p.categories[0].detectionReference=fixedReference();const before=JSON.stringify(p);
  p.images[0].id='another-photo';const n=c.normalizeProject(p);assert.deepEqual(JSON.parse(JSON.stringify(n.categories[0].detectionReference)),p.categories[0].detectionReference);
  const html=c.viewerHtml(n),restored=c.normalizeProject(JSON.parse(html.match(/<script id="imageCounterProject" type="application\/json">([\s\S]*?)<\/script>/)[1]),{viewer:true});
  assert.equal(restored.categories[0].detectionReference.dataUrl,p.categories[0].detectionReference.dataUrl);
  assert.equal(p.categories[0].detectionReference.sourceName,'reference.jpg');
});
for(const [name,alter] of Object.entries({external:r=>r.dataUrl='https://example.com/p.png',wrongSize:r=>r.dataUrl=png,empty:r=>r.examples=[],tooMany:r=>r.examples=Array(21).fill(r.examples[0]),outside:r=>r.examples[0].x=.99,badNumber:r=>r.examples[0].w=NaN,version:r=>r.version=2}))test('reject invalid fixed reference '+name,()=>{const c=setup(),p=project(),r=fixedReference();alter(r);p.categories[0].detectionReference=r;assert.throws(()=>c.normalizeProject(p));});
function project(){return {app:'image-counter',schemaVersion:4,title:'Roundtrip',categories:[{id:'cat',name:'Count',color:'#d15c52',visible:true}],settings:{},images:[{id:'image',name:'photo.png',dataUrl:png,mime:'image/png',width:1,height:1,note:'',markers:[{id:'marker',shape:'point',categoryId:'cat',x:.5,y:.5,order:1}]}]};}
function setup(){const c={MAX_IMAGES:30,MAX_FILE_BYTES:35*1024*1024,MAX_PROJECT_BYTES:220*1024*1024,MAX_VIEWER_FILE_BYTES:661*1024*1024,COLORS:['#d15c52'],Date,Math,Set,Map,Blob,atob,structuredClone,id:()=> 'generated',t:x=>x,lang:'en'};vm.createContext(c);vm.runInContext(section('function defaultSettings()','let P=')+section('function normalizeProject(','function cloneLight()')+section('function imageReviewCount(','function drawReviewBadge(')+section('function safeName()','async function compressProjectForViewer(')+section('function viewerHtml(','async function saveViewer('),c);return c;}
test('native viewer JSON and compressed logical dimensions roundtrip without mutating input',()=>{const c=setup(),p=project(),before=JSON.stringify(p),n=c.normalizeProject(p,{viewer:true});assert.equal(JSON.stringify(p),before);assert.equal(n.images[0].markers[0].x,.5);const html=c.viewerHtml(n);const parsed=JSON.parse(html.match(/<script id="imageCounterProject" type="application\/json">([\s\S]*?)<\/script>/)[1]);assert.equal(c.normalizeProject(parsed,{viewer:true}).images[0].width,1);p.images[0].width=4032;p.images[0].height=3024;assert.equal(c.normalizeProject(p,{viewer:true}).images[0].width,4032);});
for(const [name,change] of Object.entries({foreign:p=>p.app='other',future:p=>p.schemaVersion=99,missingVersion:p=>delete p.schemaVersion,tooMany:p=>p.images=Array.from({length:31},(_,i)=>({...p.images[0],id:'i'+i})),duplicateCategory:p=>p.categories.push({...p.categories[0]}),duplicateImage:p=>p.images.push({...p.images[0]}),duplicateMarker:p=>p.images[0].markers.push({...p.images[0].markers[0]}),reference:p=>p.images[0].markers[0].categoryId='missing',shape:p=>p.images[0].markers[0].shape='circle',nan:p=>p.images[0].markers[0].x=NaN,stringCoordinate:p=>p.images[0].markers[0].x='.5',outside:p=>p.images[0].markers[0].x=2,rectangle:p=>Object.assign(p.images[0].markers[0],{shape:'rect',w:.9,h:.2}),zeroDimension:p=>p.images[0].width=0,external:p=>p.images[0].dataUrl='https://example.com/pixel.png',svg:p=>p.images[0].dataUrl='data:image/svg+xml;base64,PHN2Zy8+',badBase64:p=>p.images[0].dataUrl='data:image/png;base64,!!!!',fakeRaster:p=>p.images[0].dataUrl='data:image/png;base64,PHN2Zy8+',badName:p=>p.images[0].name={},badBoolean:p=>p.images[0].completed='false',badSettings:p=>p.settings.opacity=Infinity,badDate:p=>p.images[0].capturedAt=1e99})){test('reject '+name,()=>{const c=setup(),p=project();change(p);assert.throws(()=>c.normalizeProject(p,{viewer:true}));});}
test('local unversioned drafts retain intentional optional defaults',()=>{const c=setup(),p=project();delete p.app;delete p.schemaVersion;delete p.images[0].markers[0].shape;const n=c.normalizeProject(p);assert.equal(n.schemaVersion,4);assert.equal(n.images[0].markers[0].shape,'point');assert.equal(n.images[0].markers[0].needsReview,false);});

test('legacy automatic flags migrate while manual flags and detection history survive draft and viewer roundtrips',async()=>{
  const c=setup(),p=project();
  Object.assign(p.images[0].markers[0],{shape:'rect',w:.1,h:.1,needsReview:true,autoPending:true});
  p.images[0].detectionChecks=[{categoryId:'cat',detectedAt:1720000000000,reviewed:false}];
  p.images.push({...p.images[0],id:'zero-result',markers:[],detectionChecks:[{categoryId:'cat',detectedAt:1720000000001,reviewed:false}]});
  p.images[0].markers.push({...p.images[0].markers[0],id:'manual-flag',autoPending:undefined});
  const before=JSON.stringify(p);c.P=c.normalizeProject(p);c.P.settings.draftCompression.enabled=false;
  vm.runInContext(section('async function makeDraft(','async function saveDraft(')+section('function parseViewerProject(','async function importViewerFile('),c);
  const draft=await c.makeDraft();
  for(const restored of [c.normalizeProject(draft),c.normalizeProject(c.parseViewerProject(c.viewerHtml(draft)),{viewer:true})]){
    assert.equal(restored.images[0].markers[0].autoReplaceable,true);
    assert.equal(restored.images[0].markers[0].autoPending,undefined);
    assert.equal(restored.images[0].markers[1].needsReview,true);
    assert.equal(restored.images[0].markers[1].autoReplaceable,undefined);
    assert.equal(restored.images[0].markers[0].needsReview,false);
    assert.deepEqual(JSON.parse(JSON.stringify(restored.images[0].detectionChecks)),[{categoryId:'cat',detectedAt:1720000000000,reviewed:true}]);
    assert.deepEqual(JSON.parse(JSON.stringify(restored.images[1].detectionChecks)),[{categoryId:'cat',detectedAt:1720000000001,reviewed:true}]);
    assert.equal(restored.images[1].markers.length,0);
  }
  assert.equal(JSON.stringify(p),before,'normalization must not alter imported metadata');
});

test('legacy flagged rectangles stay protected instead of gaining automatic replacement provenance',()=>{
  const c=setup(),p=project();Object.assign(p.images[0].markers[0],{shape:'rect',w:.1,h:.1,needsReview:true});
  const n=c.normalizeProject(p);
  assert.equal(n.images[0].markers[0].autoPending,undefined);
  assert.equal(n.images[0].detectionChecks,undefined);
});

for(const [name,alter] of Object.entries({
  'nonboolean replacement eligibility':p=>p.images[0].markers[0].autoReplaceable='true',
  'replacement eligibility on a point':p=>p.images[0].markers[0].autoReplaceable=true,
  'replacement eligibility on a manual flag':p=>Object.assign(p.images[0].markers[0],{shape:'rect',w:.1,h:.1,needsReview:true,autoReplaceable:true}),
  'nonboolean provenance':p=>p.images[0].markers[0].autoPending='true',
  'provenance on a reviewed result':p=>Object.assign(p.images[0].markers[0],{shape:'rect',w:.1,h:.1,needsReview:false,autoPending:true}),
  'provenance on a point':p=>Object.assign(p.images[0].markers[0],{needsReview:true,autoPending:true}),
  'nonarray checks':p=>p.images[0].detectionChecks={},
  'unknown check category':p=>p.images[0].detectionChecks[0].categoryId='missing',
  'duplicate check category':p=>p.images[0].detectionChecks.push({...p.images[0].detectionChecks[0]}),
  'nonfinite detection time':p=>p.images[0].detectionChecks[0].detectedAt=Infinity,
  'negative detection time':p=>p.images[0].detectionChecks[0].detectedAt=-1,
  'missing detection time':p=>delete p.images[0].detectionChecks[0].detectedAt,
  'missing review state':p=>delete p.images[0].detectionChecks[0].reviewed,
  'nonboolean review state':p=>p.images[0].detectionChecks[0].reviewed='false',
}))test('reject invalid quick detection metadata: '+name,()=>{
  const c=setup(),p=project();p.images[0].detectionChecks=[{categoryId:'cat',detectedAt:1720000000000,reviewed:false}];alter(p);
  assert.throws(()=>c.normalizeProject(p,{viewer:true}));
});
test('CSV editor and actual generated viewer neutralize formula text, preserve numbers and source values',()=>{const c=setup(),p=project();Object.assign(p.images[0],{id:'=IMAGE',name:'+name',note:'\t=cmd',adjustments:{brightness:100,contrast:100,grayscale:0,rotation:0}});Object.assign(p.categories[0],{id:'-category',name:' @SUM(1,2)'});Object.assign(p.images[0].markers[0],{id:'\r=marker',categoryId:'-category',x:.5});const before=JSON.stringify(p);assert.equal(c.normalizeProject(p,{viewer:true}).images[0].id,'=IMAGE');const html=c.viewerHtml(p),script=html.match(/<script>\(\(\)=>\{([\s\S]*)\}\)\(\);<\/script>/)[1],v={P:p};vm.createContext(v);vm.runInContext(script.slice(script.indexOf('const esc='),script.indexOf('const CRC='))+'\n'+'const '+script.slice(script.indexOf('catNum='),script.indexOf(';function drawImage'))+';',v);assert.equal(c.markersCsv(p),v.mcsv());assert.equal(c.summaryCsv(p),v.scsv());for(const s of ['=x','+x','-x','@x','\tx','\rx','\nx','  =x'])assert.ok(c.csvEsc(s).includes("'"));assert.equal(c.csvEsc(-2),'-2');assert.equal(c.csvEsc(2),'2');assert.match(c.markersCsv(p),/0\.500000/);assert.equal(JSON.stringify(p),before);});
test('image and aggregate byte limits use actual payload, not claimed sizes',()=>{const c=setup(),p=project();p.images[0].byteSize=1;const actual=c.embeddedRasterBytes(p.images[0].dataUrl);assert.equal(c.normalizeProject(p,{viewer:true}).images[0].byteSize,actual);c.MAX_FILE_BYTES=actual;assert.doesNotThrow(()=>c.normalizeProject(p,{viewer:true}));c.MAX_FILE_BYTES=actual-1;assert.throws(()=>c.normalizeProject(p,{viewer:true}));c.MAX_FILE_BYTES=1000;const metadata=JSON.stringify({...p,images:p.images.map(im=>({...im,dataUrl:''}))}).length*2;c.MAX_PROJECT_BYTES=metadata+actual;assert.doesNotThrow(()=>c.normalizeProject(p,{viewer:true}));c.MAX_PROJECT_BYTES--;assert.throws(()=>c.normalizeProject(p,{viewer:true}));});
test('30 images and large legitimate notes remain supported without per-text caps',()=>{const c=setup(),p=project();p.images=Array.from({length:30},(_,i)=>({...p.images[0],id:'im'+i,note:'ordinary note '.repeat(10000),markers:[{...p.images[0].markers[0],id:'marker'+i}]}));assert.equal(c.normalizeProject(p,{viewer:true}).images.length,30);});
test('JSON-only extraction does not instantiate DOMParser or execute hostile HTML',()=>{const c=setup();c.DOMParser=class{constructor(){throw Error('No DOM parsing allowed')}};vm.runInContext(section('function parseViewerProject(','async function startCamera('),c);const p=project();assert.equal(c.parseViewerProject('<img src="https://example.com/tracker"><script>throw Error("never run")</script><script type="application/json" id="imageCounterProject">'+JSON.stringify(p)+'</script>').title,p.title);assert.throws(()=>c.parseViewerProject('<script id="imageCounterProject">{}</script>'));assert.throws(()=>c.parseViewerProject('<script type="application/json" id="imageCounterProject">{}</script>'.repeat(2)));});
test('oversized files are refused before read; invalid imports keep active project and restore offer',async()=>{const c=setup(),p=project(),messages=[];Object.assign(c,{P:p,restoreOfferGeneration:7,restoreOffer:{images:3},Toast:{show:m=>messages.push(m)},console:{error(){}},loadImage:()=>{throw Error('Must not decode invalid data')}});vm.runInContext(section('function parseViewerProject(','async function startCamera('),c);let reads=0;await c.importViewerFile({size:c.MAX_VIEWER_FILE_BYTES+1,text:async()=>{reads++;return ''}});assert.equal(reads,0);for(const invalid of [null,{...p,app:'other'},{...p,schemaVersion:999},{...p,images:[]}]){const html='<script type="application/json" id="imageCounterProject">'+JSON.stringify(invalid)+'</script>';await c.importViewerFile({size:Buffer.byteLength(html),text:async()=>html});assert.equal(c.P,p);assert.equal(c.restoreOfferGeneration,7);assert.equal(c.restoreOffer.images,3)}assert.equal(messages.at(-1),'viewerImportFail');});
test('production minimum-size edge resize survives actual draft and viewer roundtrip',async()=>{const c=setup();c.P=c.normalizeProject(project(),{viewer:true});c.P.settings.draftCompression.enabled=false;const im=c.P.images[0],m=im.markers[0];Object.assign(m,{shape:'rect',x:.8,y:.8,w:.2,h:.2});Object.assign(c,{pointers:new Map([[1,{x:.8,y:.8}]]),gesture:null,interaction:{type:'resize',marker:m,handle:'tl'},screenPoint:e=>({x:e.x,y:e.y}),screenToOriginal:(x,y)=>({x,y}),markActiveIncomplete(){im.completed=false},renderCanvas(){}});vm.runInContext(section('function pointerMove(','function pointerUp(')+section('async function makeDraft(','async function saveDraft(')+section('function parseViewerProject(','async function importViewerFile('),c);c.pointerMove({pointerId:1,x:1,y:1});assert.ok(m.x+m.w<=1&&m.y+m.h<=1,'native minimum size must stay inside the image');assert.equal(m.w,.003);assert.equal(m.h,.003);const draft=await c.makeDraft();assert.equal(c.normalizeProject(draft).images[0].markers[0].w,.003);const restored=c.normalizeProject(c.parseViewerProject(c.viewerHtml(draft)),{viewer:true});assert.equal(restored.images[0].markers[0].x,m.x);});
test('legacy native .003 edge overhang is narrowly repaired without mutating original data',()=>{const c=setup();for(const [x,y,w,h] of [[1,1,.003,.003],[.999,.4,.003,.2],[.4,.998,.2,.003]]){const p=project();Object.assign(p.images[0].markers[0],{shape:'rect',x,y,w,h});const before=JSON.stringify(p);for(const viewer of [true,false]){const m=c.normalizeProject(p,{viewer}).images[0].markers[0];assert.ok(m.x+m.w<=1&&m.y+m.h<=1);assert.equal(m.w,w);assert.equal(m.h,h)}assert.equal(JSON.stringify(p),before)}for(const [x,y,w,h] of [[1,1,.004,.003],[1.001,1,.003,.003],[.999,.5,.01,.2],[-.001,1,.003,.003]]){const p=project();Object.assign(p.images[0].markers[0],{shape:'rect',x,y,w,h});assert.throws(()=>c.normalizeProject(p,{viewer:true}))}});

test('later corrupt photo does not replace active project or request confirmation',async()=>{
  const c=setup(),old=project(),incoming=project(),messages=[],decodes=[];
  incoming.images.push({...incoming.images[0],id:'second',markers:[],dataUrl:png});
  Object.assign(c,{P:old,restoreOfferGeneration:0,Toast:{show:key=>messages.push(key)},console:{error(){}},loadImage:async url=>{decodes.push(url);if(decodes.length===2)throw Error('corrupt');return{}},Confirm:{ask(){throw Error('must not ask before complete validation')}}});
  vm.runInContext(section('function parseViewerProject(','async function startCamera('),c);
  const html=c.viewerHtml(incoming);
  await c.importViewerFile({size:html.length,text:async()=>html});
  assert.equal(c.P,old);assert.equal(decodes.length,2);assert.equal(messages.at(-1),'viewerImportFail');
});

test('multi-photo references roundtrip and validate every independent PNG and box',()=>{
  const c=setup(),p=project(),ref=fixedReference();
  ref.sources=[fixedReference(),fixedReference()];
  ref.sources[1].sourceName='second.jpg';
  ref.sources[1].frame={x:0,y:.25,w:1,h:.5};
  ref.examples.push({x:.55,y:.25,w:.3,h:.3});
  p.categories[0].detectionReference=ref;
  const normalized=c.normalizeProject(p);
  const html=c.viewerHtml(normalized);
  const data=JSON.parse(html.match(/<script id="imageCounterProject" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(JSON.parse(JSON.stringify(c.normalizeProject(data,{viewer:true}).categories[0].detectionReference)),ref);
  for(const corrupt of [
    r=>r.sources.pop(),r=>r.sources.push(fixedReference()),r=>r.sources=null,
    r=>r.sources[1].dataUrl='https://example.org/photo.png',r=>r.sources[0].dataUrl=png,
    r=>r.sources[1].frame.w=-1,r=>r.sources[1].examples[0].x=Infinity,
    r=>r.sources[0].examples=[],r=>r.sources[0].sources=[fixedReference()]
  ]){
    const invalid=structuredClone(p);corrupt(invalid.categories[0].detectionReference);
    assert.throws(()=>c.normalizeProject(invalid,{viewer:true}));
  }
});

test('per-type preview sensitivity survives drafts and saved work, retaining zero and rejecting invalid values',()=>{
  const c=setup(),p=project();
  assert.equal(c.normalizeProject(p).categories[0].detectionSensitivity,undefined);
  for(const level of [0,50,67,100]){
    p.categories[0].detectionSensitivity=level;
    const normalized=c.normalizeProject(p);
    assert.equal(normalized.categories[0].detectionSensitivity,level);
    const html=c.viewerHtml(normalized);
    const saved=JSON.parse(html.match(/<script id="imageCounterProject" type="application\/json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(c.normalizeProject(saved,{viewer:true}).categories[0].detectionSensitivity,level);
  }
  for(const level of [null,NaN,Infinity,'50',1.5,-1,101]){
    p.categories[0].detectionSensitivity=level;assert.throws(()=>c.normalizeProject(p));
  }
});

test('per-type exclusions survive draft and viewer import, old projects have no default exclusions',()=>{
  const c=setup(),p=project();
  assert.equal(c.normalizeProject(p).categories[0].detectionExclusion,undefined);
  p.categories[0].detectionReference=fixedReference();
  p.categories[0].detectionExclusion={reference:fixedReference(),strength:2};
  const draft=c.normalizeProject(p),html=c.viewerHtml(draft);
  const json=JSON.parse(html.match(/<script id="imageCounterProject" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  for(const saved of [draft,c.normalizeProject(json,{viewer:true})]){
    assert.deepEqual(JSON.parse(JSON.stringify(saved.categories[0].detectionExclusion)),p.categories[0].detectionExclusion);
  }
});
test('reject invalid strengths, missing references and malformed exclusion snapshots',()=>{
  const c=setup(),p=project(),reference=fixedReference();
  for(const e of [null,{},...[-1,3,1.5,'2',null].map(strength=>({strength,reference})),
    {strength:1},{strength:0,reference:{...reference,examples:[]}},
    {strength:1,reference:{...reference,dataUrl:'https://example.com/a.png'}},
    {strength:2,reference:{...reference,sources:[reference,reference]}}]){
    p.categories[0].detectionExclusion=e;
    assert.throws(()=>c.normalizeProject(p,{viewer:true}));
  }
});
test('exclusion off is optional, validated and preserved through work HTML',()=>{
  const c=setup(),p=project(),e=p.categories[0].detectionExclusion={reference:fixedReference(),strength:1,disabled:true};
  const html=c.viewerHtml(c.normalizeProject(p));
  const json=JSON.parse(html.match(/<script id="imageCounterProject" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(JSON.parse(JSON.stringify(c.normalizeProject(json,{viewer:true}).categories[0].detectionExclusion)),e);
  for(const bad of ['false',1,null,{}]){e.disabled=bad;assert.throws(()=>c.normalizeProject(p))}
});

function setFixture(){
  const c=setup(),p=project(),saved=[];
  Object.assign(c,{P:p,quickState:{},resetReviewSelection(){},pushHistory:()=>saved.push(structuredClone(p)),touch(){}});
  vm.runInContext(section('// SETS:CORE:BEGIN','// SETS:CORE:END')+
    section('function sensitivityThreshold(','// A tap estimates size')+
    section('function referenceSources(','async function loadReferenceSources('),c);
  vm.runInContext(section('function decodeBase64Bytes(','async function inflateEmbeddedAsset(')+section('const CRC=','const u16='),c);
  const category=p.categories[0];
  category.detectionReference=fixedReference();category.detectionSensitivity=77;
  category.detectionExclusion={strength:2,disabled:true,reference:fixedReference()};
  const set=c.captureExampleSet(category,'Nuts');
  return {c,p,set,category,saved};
}
test('sets preserve reusable snapshots, disabled exclusions and preset overrides without work data',()=>{
  const {c,category,set}=setFixture();
  assert.deepEqual(Object.keys(set).sort(),['exclusion','format','name','positive','sensitivity','version']);
  assert.equal(set.sensitivity,77);assert.equal(set.exclusion.disabled,true);
  assert.equal(set.exclusion.strength,2);
  assert.equal(c.captureExampleSet(category,'preset',.05).sensitivity,50);
  assert.equal(c.captureExampleSet(category,'preset',.01).sensitivity,100);
  const ref=category.detectionReference;ref.sources=[fixedReference(),fixedReference()];
  ref.examples.push({...ref.examples[0]});
  const multi=c.captureExampleSet(category,'several');
  assert.equal(multi.positive.length,2);
  assert.equal(multi.positive[0].sources,undefined);
  multi.positive[0].examples[0].x=.3;
  assert.equal(ref.sources[0].examples[0].x,.1);
  set.positive[0].examples[0].extra={private:true};
  assert.equal(c.cleanExampleSet(set).positive[0].examples[0].extra,undefined);
});
test('portable sets reject bad formats, external images, invalid settings and over 20 total boxes per sign',()=>{
  const {c,set}=setFixture();
  for(const mutate of [
    v=>v.version=2,v=>v.format='image-counter',v=>v.name=' ',v=>v.sensitivity=101,v=>v.sensitivity=.5,
    v=>v.positive=[],v=>v.positive[0].dataUrl='https://example.org/a.png',v=>v.positive[0].frame={},
    v=>v.positive[0].sources=[],v=>v.exclusion.disabled=1,v=>v.exclusion.strength=-1,
    v=>v.exclusion.sources[0].examples[0].x=.99,v=>v.exclusion.sources=Array(21).fill(fixedReference()),
    v=>{v.positive=Array.from({length:20},fixedReference);v.positive[1].examples.push(fixedReference().examples[0])}
  ]){
    const invalid=structuredClone(set);mutate(invalid);
    assert.throws(()=>c.cleanExampleSet(invalid));
  }
});
test('cancelled set decoding and malformed decoded dimensions cannot build settings',async()=>{
  const {c,set,saved}=setFixture();
  // Use the fixture with its original checksum for the independent decode checks.
  set.positive[0].dataUrl=png;
  c.loadImage=async()=>({naturalWidth:640,naturalHeight:1});
  await assert.rejects(c.prepareExampleSet(set,()=>true),/setInvalid/);
  let current=true;
  c.loadImage=async()=>{current=false;return {naturalWidth:640,naturalHeight:640}};
  await assert.rejects(c.prepareExampleSet(set,()=>current),/cancelled/);
  assert.equal(saved.length,0);
});
test('apply replaces all detection settings without writing marks and validates before one undo point',()=>{
  const {c,p,category,saved}=setFixture();
  const settings={detectionReference:fixedReference(),detectionSensitivity:42};
  const before=structuredClone(p.images);
  assert.throws(()=>c.applyExampleSet(p,null,'Count',settings));
  assert.throws(()=>c.applyExampleSet(p,{},'',settings));
  assert.throws(()=>c.applyExampleSet(p,category,'',{...settings,detectionSensitivity:-1}));
  assert.throws(()=>c.applyExampleSet(project(),null,'new',settings));
  assert.equal(saved.length,0);
  const applied=c.applyExampleSet(p,category,'',settings);
  assert.equal(applied.id,category.id);assert.equal(applied.name,category.name);
  assert.equal(applied.detectionExclusion,undefined);assert.equal(applied.detectionSensitivity,42);
  assert.deepEqual(saved[0].categories[0],category);
  assert.equal(saved.length,1);assert.deepEqual(p.images,before);
  const added=c.applyExampleSet(p,null,'Another',settings);
  assert.equal(added.id,'generated');assert.equal(c.activeCategoryId,added.id);
  assert.equal(p.categories[0],applied);assert.equal(p.categories.length,2);assert.deepEqual(p.images,before);
});

test('set PNGs require a complete image with valid checksums and no trailing data',()=>{
  const {c}=setFixture();
  c.validateSetPng(png);
  const copy=Buffer.from(png.split(',')[1],'base64');
  copy[45]^=1;
  for(const url of [png.slice(0,-16),png.slice(0,-4),png+'AAAA','data:image/png;base64,'+copy.toString('base64')]){
    assert.throws(()=>c.validateSetPng(url));
  }
});
