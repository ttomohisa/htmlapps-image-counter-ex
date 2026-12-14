const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let source=fs.readFileSync(process.env.IMAGE_COUNTER_HTML||path.join(__dirname,'../src/index.template.html'),'utf8');
if(source.includes('id="self-extract-payload"'))source=require('node:zlib').gunzipSync(Buffer.from(source.match(/<script id="self-extract-payload" type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/)[1],'base64')).toString('utf8');
function section(a,b){const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,`Missing ${a}`);return source.slice(i,j)}
const box=(x=.1)=>({x,y:.2,w:.15,h:.2,score:.8});
const plain=value=>JSON.parse(JSON.stringify(value));
const autoMarker=(id,x=.1,extra={})=>({id,shape:'rect',categoryId:'a',x,y:.2,w:.15,h:.2,order:1,createdAt:123,needsReview:false,autoReplaceable:true,...extra});
function setup(mode='append'){
  const reference={examples:[box()],dataUrl:'ref'},category={id:'a',detectionReference:reference},images=['one','two','three'].map(id=>({id,name:id,dataUrl:id,markers:[],detectionChecks:[],completed:true,adjustments:{rotation:0}}));
  const c={setMode(){},resetReviewSelection(){},cancelMarkerInteraction(){},pointers:new Map(),gesture:null,Number,Math,Date,Set,Map,Array,Error,structuredClone,P:{images,categories:[category],settings:{}},history:[],future:[],activeImageId:'one',activeCategoryId:'a',selectedMarkerId:null,lastMarkerId:null,lastMarkerAt:0,quickState:{run:null,report:null},autoState:{model:{}},$:()=>({}),renderAll(){},renderStorageSoon(){},scheduleSave(){},renderQuickDetection(){},id:(()=>{let i=0;return()=>String(++i)})()};
  c.activeImage=()=>c.P.images.find(im=>im.id===c.activeImageId);
  vm.createContext(c);vm.runInContext(section('// AUTO:CORE:BEGIN','// AUTO:CORE:END')+section('function cloneLight()','function dataUrlBytes(')+section('function nextOrder(im)','function addPoint(')+section('// QUICK:CORE:BEGIN','// QUICK:CORE:END'),c);
  const run={project:c.P,category,reference,model:c.autoState.model,mode,sources:images.map(image=>({image,dataUrl:image.dataUrl})),targets:images,rows:[],added:0,removed:0,historyStarted:false,index:0};c.quickState.run=run;
  c.finishQuickDetection=(r,phase)=>{if(c.quickState.run!==r)return;c.quickState.run=null;r.phase=phase;c.quickState.report=r;r.cancelInference?.()};
  return {c,run,images,category};
}
test('quick apply adds only nonduplicates to the captured photo without review flags, in one undoable transaction',()=>{
  const {c,run,images}=setup();images[0].markers=[{id:'manual',shape:'point',categoryId:'a',x:.15,y:.25,needsReview:false,order:1}];
  c.activeImageId='three';
  assert.equal(c.quickCommitResult(run,images[0],[box(),box(.6)]).added,1);
  assert.equal(c.quickCommitResult(run,images[1],[box()]).added,1);
  assert.equal(c.history.length,1);assert.equal(images[0].markers[0].needsReview,false);
  assert.equal(images[0].markers[1].needsReview,false);assert.equal(images[1].markers[0].needsReview,false);
  assert.equal(images[0].markers[1].autoReplaceable,true);assert.equal(images[1].markers[0].autoReplaceable,true);
  assert.equal(images[2].markers.length,0);assert.equal(images[2].completed,true);
  c.undo();assert.equal(c.P.images[0].markers.length,1);assert.equal(c.P.images[1].markers.length,0);assert.equal(c.P.images[1].completed,true);
  c.redo();assert.equal(c.P.images[1].markers[0].needsReview,false);assert.equal(c.P.images[1].markers[0].autoReplaceable,true);
});
test('append retains prior automatic results and filters new candidates against them',()=>{
  const {c,run,images}=setup();images[0].markers=[autoMarker('old')];const before=plain(images[0].markers);
  const result=c.quickCommitResult(run,images[0],[box(),box(.6)]);
  assert.equal(result.added,1);assert.equal(result.duplicates,1);assert.deepEqual(plain(images[0].markers.slice(0,1)),before);
  assert.equal(images[0].markers[1].autoReplaceable,true);assert.equal(images[0].markers[1].needsReview,false);
});
test('replace removes only untouched automatic markers of the captured type',()=>{
  const {c,run,images}=setup('replace');c.P.categories.push({id:'b',visible:false});c.activeCategoryId='b';
  const legacy=autoMarker('legacy',.1,{y:.6});delete legacy.autoReplaceable;
  images[0].markers=[autoMarker('replace-me'),autoMarker('reviewed',.4,{autoReplaceable:undefined}),autoMarker('other-type',.7,{categoryId:'b'}),legacy,
    autoMarker('manual',.4,{y:.6,autoReplaceable:false}),autoMarker('untrusted-tag',.7,{y:.6,autoReplaceable:'true'})];
  const retained=plain(images[0].markers.slice(1)),candidates=images[0].markers.map(m=>({x:m.x,y:m.y,w:m.w,h:m.h,score:.8}));
  const result=c.quickCommitResult(run,images[0],candidates);
  assert.equal(result.added,1,'the removed marker must not block its corrected replacement');assert.equal(result.duplicates,5);
  assert.deepEqual(plain(images[0].markers.slice(0,5)),retained);assert.equal(images[0].markers.length,6);
  assert.equal(images[0].markers.some(m=>m.id==='replace-me'),false);assert.equal(images[0].markers[5].autoReplaceable,true);
  assert.equal(images[0].markers[5].needsReview,false);assert.equal(images[0].completed,false);assert.equal(c.history.length,1);
  assert.equal(result.removed,1);assert.equal(run.removed,1);
});
test('replacement retains manual points and nonboolean review flags even when their auto tag is truthy',()=>{
  const {c,run,images}=setup('replace');images[0].markers=[{id:'manual-point',shape:'point',categoryId:'a',x:.15,y:.25,needsReview:true,order:1},autoMarker('nonboolean-review',.6,{needsReview:'true'})];
  const before=plain(images[0].markers),result=c.quickCommitResult(run,images[0],[box(),box(.6)]);
  assert.equal(result.added,0);assert.equal(result.removed,0);assert.equal(result.duplicates,2);assert.deepEqual(plain(images[0].markers),before);
});
test('a valid zero-candidate replacement removes pending markers and Undo restores their exact metadata',()=>{
  const {c,run,images}=setup('replace');images[0].markers=[autoMarker('old',.1,{order:17})];c.P.updatedAt=123;c.future.push({sentinel:1});
  const before=plain(images[0]);const result=c.quickCommitResult(run,images[0],[]);
  assert.equal(result.added,0);assert.equal(result.removed,1);assert.equal(images[0].markers.length,0);assert.equal(images[0].completed,false);assert.equal(c.history.length,1);assert.equal(c.future.length,0);
  c.undo();assert.deepEqual(plain(images[0]),before);c.redo();assert.equal(images[0].markers.length,0);assert.equal(images[0].completed,false);
});
test('duplicates-only replacement keeps protected markers but records detection without reopening a completed photo',()=>{
  const {c,run,images}=setup('replace');images[0].markers=[autoMarker('flagged',.1,{autoReplaceable:undefined,needsReview:true})];c.P.updatedAt=123;c.future.push({sentinel:1});let saves=0;c.scheduleSave=()=>saves++;
  const before=plain(images[0].markers),result=c.quickCommitResult(run,images[0],[box()]);
  assert.equal(result.added,0);assert.equal(result.duplicates,1);assert.equal(result.removed,0);assert.deepEqual(plain(images[0].markers),before);
  assert.equal(images[0].detectionChecks.length,1);assert.equal(images[0].detectionChecks[0].categoryId,'a');assert.equal(images[0].detectionChecks[0].reviewed,true);
  assert.ok(Number.isFinite(images[0].detectionChecks[0].detectedAt));assert.equal(images[0].completed,true);assert.equal(c.history.length,1);assert.equal(c.future.length,0);assert.equal(saves,1);
});
test('replacement across photos is one Undo transaction including original marker metadata',async()=>{
  const {c,run,images}=setup('replace');images[0].markers=[autoMarker('old-one')];images[1].markers=[autoMarker('old-two',.1,{order:7})];
  const before=plain(images);c.quickInferImage=async(r,im)=>({candidates:im.id==='two'?[]:[box(.6)],truncated:0});
  await c.quickProcessImages(run);assert.equal(c.history.length,1);assert.equal(images[0].markers.some(m=>m.id==='old-one'),false);assert.equal(images[1].markers.length,0);assert.equal(images[2].markers.length,1);
  const after=plain(images);c.undo();assert.deepEqual(plain(images),before);c.redo();assert.deepEqual(plain(images),after);
});
test('zero and repeated successful results share history and record the current type check only once',()=>{
  const {c,run,images}=setup();c.future.push({sentinel:1});images[0].detectionChecks=[{categoryId:'b',detectedAt:456,reviewed:true},{categoryId:'a',detectedAt:123,reviewed:true}];
  const before=plain(images[0]);c.quickCommitResult(run,images[0],[]);assert.equal(c.history.length,1);assert.equal(c.future.length,0);assert.equal(images[0].completed,true);
  assert.equal(images[0].detectionChecks.length,2);assert.deepEqual(plain(images[0].detectionChecks.find(check=>check.categoryId==='b')),{categoryId:'b',detectedAt:456,reviewed:true});
  assert.equal(images[0].detectionChecks.find(check=>check.categoryId==='a').reviewed,true);
  c.quickCommitResult(run,images[0],[box()]);c.quickCommitResult(run,images[0],[box()]);
  assert.equal(c.history.length,1);assert.equal(images[0].markers.length,1);assert.equal(images[0].detectionChecks.length,2);
  c.undo();assert.deepEqual(plain(images[0]),before);
});
for(const change of ['project','pixels','reference','category','model','images','cancel'])test(`stale ${change} rejects replacement and preserves prior results`,()=>{
  const {c,run,images,category}=setup('replace');images[0].markers=[autoMarker('old')];images[0].detectionChecks=[{categoryId:'a',detectedAt:123,reviewed:false}];c.future.push({sentinel:1});c.P.updatedAt=123;
  if(change==='project')c.P={...c.P};if(change==='pixels')images[0].dataUrl='changed';if(change==='reference')category.detectionReference={};
  if(change==='category')c.P.categories=[];if(change==='model')c.autoState.model={};if(change==='images')c.P.images=images.slice(1);if(change==='cancel')c.quickState.run=null;
  const before=plain(images[0]);assert.equal(c.quickRunCurrent(run),false);assert.equal(c.quickCommitResult(run,images[0],[box()]).added,0);assert.equal(c.history.length,0);
  assert.deepEqual(plain(images[0]),before);assert.equal(c.future.length,1);assert.equal(c.P.updatedAt,123);
});
test('a current-photo run cannot replace markers or record a check on an untargeted photo',()=>{
  const {c,run,images}=setup('replace');run.targets=[images[0]];images[1].markers=[autoMarker('untargeted')];const before=plain(images[1]);
  assert.equal(c.quickCommitResult(run,images[1],[]).added,0);assert.deepEqual(plain(images[1]),before);assert.equal(c.history.length,0);
});
test('all photos run sequentially, retaining prior completed results on cancellation',async()=>{
  const {c,run,images}=setup();let release;const calls=[];
  c.quickInferImage=async(r,im)=>{calls.push(im.id);if(im.id==='two')await new Promise(resolve=>release=resolve);return{candidates:[box()],truncated:0}};
  const pending=c.quickProcessImages(run);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,['one','two']);assert.equal(images[0].markers.length,1);assert.equal(images[1].markers.length,0);
  c.finishQuickDetection(run,'cancelled');release();await pending;
  assert.deepEqual(calls,['one','two']);assert.equal(images[1].markers.length,0);assert.equal(c.history.length,1);
  c.undo();assert.equal(c.P.images[0].markers.length,0);
});
test('stopping a replacement batch keeps completed replacements and preserves the pending and later photos',async()=>{
  const {c,run,images}=setup('replace');for(const im of images){im.markers=[autoMarker(`old-${im.id}`)];im.detectionChecks=[{categoryId:'a',detectedAt:123,reviewed:false}]}
  const before=plain(images);let release;const calls=[];c.quickInferImage=async(r,im)=>{calls.push(im.id);if(im.id==='two')await new Promise(resolve=>release=resolve);return{candidates:[box(.6)],truncated:0}};
  const pending=c.quickProcessImages(run);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,['one','two']);assert.equal(images[0].markers.some(m=>m.id==='old-one'),false);assert.deepEqual(plain(images[1]),before[1]);assert.deepEqual(plain(images[2]),before[2]);
  c.finishQuickDetection(run,'cancelled');release();await pending;
  assert.deepEqual(calls,['one','two']);assert.deepEqual(plain(images[1]),before[1]);assert.deepEqual(plain(images[2]),before[2]);assert.equal(run.rows.length,1);assert.equal(run.rows[0].removed,1);assert.equal(c.history.length,1);
  c.undo();assert.deepEqual(plain(images),before);
});
for(const error of ['autoInvalidImage','autoModelError'])test(`${error} preserves old automatic markers and detection metadata during replacement`,async()=>{
  const {c,run,images}=setup('replace');for(const im of images){im.markers=[autoMarker(`old-${im.id}`)];im.detectionChecks=[{categoryId:'a',detectedAt:123,reviewed:true}]}
  const before=plain(images);c.quickInferImage=async(r,im)=>{if(im.id==='two')throw new Error(error);return{candidates:[],truncated:0}};
  await c.quickProcessImages(run);assert.deepEqual(plain(images[1]),before[1]);assert.equal(images[0].markers.length,0);assert.equal(images[0].detectionChecks[0].reviewed,true);
  if(error==='autoModelError')assert.deepEqual(plain(images[2]),before[2]);else assert.equal(images[2].markers.length,0);
  assert.equal(run.rows[1].error,error);assert.equal(c.history.length,1);c.undo();assert.deepEqual(plain(images),before);
});
test('bad photos are reported and skipped, while a model failure stops the batch',async()=>{
  for(const error of ['autoInvalidImage','autoModelError']){
    const {c,run,images}=setup();c.quickInferImage=async(r,im)=>{if(im.id==='two')throw new Error(error);return{candidates:[box()],truncated:2}};
    await c.quickProcessImages(run);
    assert.equal(images[0].markers.length,1);assert.equal(images[1].markers.length,0);
    assert.equal(images[2].markers.length,error==='autoInvalidImage'?1:0);
    assert.equal(run.rows[1].error,error);assert.equal(run.rows[0].truncated,2);assert.equal(run.phase,error==='autoInvalidImage'?'done':'error');
  }
});
function reply(worker,data){worker.onmessage({data:{requestId:worker.data.requestId,...data}})}
function runner(mode='append'){
  const {c,run,images}=setup(mode),bitmaps=[],revoked=[],workers=[];run.backend='wasm';run.precision='fp32';run.threshold=.05;run.model.arrayBuffer=async()=>new ArrayBuffer(3);
  Object.assign(c,{Blob,StandaloneAssets:{bytesAsync:async()=>new Uint8Array(3)},loadImage:async src=>({src}),createImageBitmap:async image=>{const b={image,closed:0,close(){this.closed++}};bitmaps.push(b);return b},autoWorkerSource:()=>'',I18N:{ja:{autoModelError:'error'}},URL:{createObjectURL:()=>`blob:${Math.random()}`,revokeObjectURL:u=>revoked.push(u)},Worker:class{constructor(url,options){this.url=url;this.options=options;workers.push(this);this.terminated=0}postMessage(data,transfers){this.data=data;this.transfers=transfers}terminate(){this.terminated++}}});
  vm.runInContext(section('// QUICK:RUNNER:BEGIN','// QUICK:RUNNER:END'),c);return{c,run,images,bitmaps,revoked,workers};
}
test('headless runner retains the same worker for later photos and releases it at batch completion',async()=>{
  const {c,run,images,bitmaps,revoked,workers}=runner(),pending=c.quickInferImage(run,images[1]);
  await new Promise(resolve=>setImmediate(resolve));const w=workers[0];
  assert.equal(w.data.bitmap.image.src,'two');assert.equal(w.data.referenceBitmap.image.src,'ref');assert.equal(w.options.type,'classic');assert.equal(w.data.module.byteLength,3);assert.equal(w.data.moduleUrl,undefined);assert.equal(w.transfers.length,5);assert.ok(w.transfers.includes(w.data.module));
  reply(w,{phase:'processing'});assert.equal(run.phase,'processing');
  reply(w,{phase:'result',candidates:[box()],truncated:4});const result=await pending;
  assert.equal(result.candidates.length,1);assert.equal(result.truncated,4);assert.equal(w.terminated,0);assert.equal(revoked.length,0);assert.equal(typeof run.cancelInference,'function');
  const next=c.quickInferImage(run,images[2]);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(workers.length,1);assert.equal(w.data.bitmap.image.src,'three');assert.equal(w.data.referenceBitmap,undefined);assert.equal(w.data.model,undefined);assert.equal(w.data.module,undefined);assert.equal(w.transfers.length,1);assert.equal(w.data.requestId,2);
  reply(w,{phase:'result',candidates:[],truncated:0});await next;
  assert.equal(bitmaps.length,3,'two targets and one reference');c.finishQuickDetection(run,'done');
  assert.equal(w.terminated,1);assert.equal(revoked.length,1);assert.equal(run.cancelInference,null);
  // Transferred bitmaps belong to the worker and must not be closed by the sender.
  assert.ok(bitmaps.every(b=>b.closed===0));
});

test('a failed target decode is skipped without rebuilding the surviving batch runtime',async()=>{
  const {c,run,images,workers}=runner();let assets=0,models=0;const loaded=[];
  c.StandaloneAssets.bytesAsync=async()=>{assets++;return new Uint8Array(3)};run.model.arrayBuffer=async()=>{models++;return new ArrayBuffer(3)};
  c.loadImage=async src=>{loaded.push(src);if(src==='two')throw new Error('bad photo');return{src}};
  const batch=c.quickProcessImages(run);await new Promise(resolve=>setImmediate(resolve));reply(workers[0],{phase:'result',candidates:[box()],truncated:0});
  await new Promise(resolve=>setImmediate(resolve));assert.equal(workers.length,1);assert.equal(workers[0].data.bitmap.image.src,'three');
  reply(workers[0],{phase:'result',candidates:[box()],truncated:0});await batch;
  assert.equal(run.phase,'done');assert.equal(run.rows[1].error,'autoInvalidImage');assert.equal(assets,2);assert.equal(models,1);assert.equal(loaded.filter(src=>src==='ref').length,1);
  assert.deepEqual(images.map(im=>im.markers.length),[1,0,1]);assert.equal(workers[0].terminated,1);assert.equal(run.inferenceRuntime,undefined);
});

test('late earlier-photo replies cannot complete the next photo request',async()=>{
  const {c,run,images,workers}=runner();const first=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));
  const w=workers[0];reply(w,{phase:'result',candidates:[box()],truncated:0});await first;
  let settled=false;const second=c.quickInferImage(run,images[1]).then(result=>{settled=true;return result});await new Promise(resolve=>setImmediate(resolve));
  reply(w,{requestId:1,phase:'result',candidates:[box(.6)],truncated:0});await new Promise(resolve=>setImmediate(resolve));assert.equal(settled,false);
  reply(w,{phase:'result',candidates:[],truncated:0});assert.equal((await second).candidates.length,0);c.finishQuickDetection(run,'done');
});

for(const requestId of [undefined,NaN,3,'1'])test(`invalid worker request identity ${String(requestId)} fails without adding markers`,async()=>{
  const {c,run,images,workers}=runner();const pending=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));
  workers[0].onmessage({data:{requestId,phase:'result',candidates:[box()],truncated:0}});await assert.rejects(pending,/autoInvalidOutput/);
  assert.equal(workers[0].terminated,1);assert.equal(images[0].markers.length,0);assert.equal(run.inferenceRuntime,undefined);
});

test('a worker error during the next target decode rejects promptly and closes a late bitmap',async()=>{
  const {c,run,images,workers,bitmaps}=runner();const first=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));reply(workers[0],{phase:'result',candidates:[],truncated:0});await first;
  let release;const makeBitmap=c.createImageBitmap;c.createImageBitmap=async image=>{const bitmap=await makeBitmap(image);await new Promise(resolve=>release=resolve);return bitmap};
  const second=c.quickInferImage(run,images[1]);await new Promise(resolve=>setImmediate(resolve));workers[0].onerror({preventDefault(){}});await assert.rejects(second,/autoModelError/);
  release();await new Promise(resolve=>setImmediate(resolve));assert.equal(workers[0].terminated,1);assert.equal(bitmaps[2].closed,1);
});

test('a new batch creates fresh runtime state instead of reusing a previous run',async()=>{
  const {c,run,images,workers}=runner();const first=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));reply(workers[0],{phase:'result',candidates:[],truncated:0});await first;c.finishQuickDetection(run,'done');
  const next={...run,rows:[]};c.quickState.run=next;const second=c.quickInferImage(next,images[0]);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(workers.length,2);assert.equal(workers[1].data.requestId,1);assert.equal(workers[1].data.referenceBitmap.image.src,'ref');assert.ok(workers[1].data.model);
  reply(workers[1],{phase:'result',candidates:[],truncated:0});await second;c.finishQuickDetection(next,'done');assert.equal(workers[1].terminated,1);
});
test('cancelling during asset loading rejects immediately without starting a late worker',async()=>{
  const {c,run,images,workers,bitmaps}=runner();let release;const gate=new Promise(resolve=>release=resolve);c.StandaloneAssets.bytesAsync=async()=>{await gate;return new Uint8Array(3)};
  const pending=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));assert.equal(bitmaps.length,1);run.cancelInference();await assert.rejects(pending,/autoCancelled/);
  release(new Uint8Array(3));await new Promise(resolve=>setImmediate(resolve));assert.equal(workers.length,0);assert.equal(bitmaps[0].closed,1);
});
for(const [label,result] of [['explicit zero',{phase:'result',candidates:[],truncated:0}],['omitted truncation count',{phase:'result',candidates:[]}]])test(`a validated empty worker result (${label}) completes replacement and records the photo for review`,async()=>{
  const {c,run,images,workers}=runner('replace');run.targets=[images[0]];images[0].markers=[autoMarker('old')];
  const pending=c.quickProcessImages(run);await new Promise(resolve=>setImmediate(resolve));reply(workers[0],result);await pending;
  assert.equal(run.phase,'done');assert.equal(images[0].markers.length,0);assert.equal(images[0].detectionChecks[0].reviewed,true);assert.equal(run.rows[0].added,0);assert.equal(run.rows[0].removed,1);assert.equal(c.history.length,1);
});
for(const candidates of [[],[box(.6)]])test(`capped replacement output (${candidates.length} returned candidates) preserves prior markers and review metadata`,async()=>{
  const {c,run,images,workers}=runner('replace');run.targets=[images[0]];images[0].markers=[autoMarker('old')];images[0].detectionChecks=[{categoryId:'a',detectedAt:123,reviewed:true}];c.future.push({sentinel:1});c.P.updatedAt=123;const before=plain(images[0]);
  const pending=c.quickProcessImages(run);await new Promise(resolve=>setImmediate(resolve));reply(workers[0],{phase:'result',candidates,truncated:1});await pending;
  assert.deepEqual(plain(images[0]),before);assert.equal(c.history.length,0);assert.equal(c.future.length,1);assert.equal(c.P.updatedAt,123);assert.equal(run.phase,'error');assert.equal(run.rows[0].error,'autoReplaceTruncated');assert.equal(workers[0].terminated,1);
});
test('capped append output keeps prior markers and reports the omitted candidate count',async()=>{
  const {c,run,images,workers}=runner('append');run.targets=[images[0]];images[0].markers=[autoMarker('old')];const before=plain(images[0].markers[0]);
  const pending=c.quickProcessImages(run);await new Promise(resolve=>setImmediate(resolve));reply(workers[0],{phase:'result',candidates:[box(.6)],truncated:3});await pending;
  assert.equal(run.phase,'done');assert.deepEqual(plain(images[0].markers[0]),before);assert.equal(images[0].markers.length,2);assert.equal(images[0].detectionChecks.length,1);assert.equal(images[0].detectionChecks[0].reviewed,true);assert.equal(run.rows[0].truncated,3);assert.equal(run.rows[0].added,1);assert.equal(run.rows[0].removed,0);
});
for(const [label,result] of [
  ['missing candidates',{phase:'result',truncated:0}],
  ['invalid box among valid boxes',{phase:'result',candidates:[box(),{...box(.6),w:0}],truncated:0}],
  ['invalid box only',{phase:'result',candidates:[{...box(),x:-.1}],truncated:0}],
  ['nonfinite geometry',{phase:'result',candidates:[{...box(),x:Infinity}],truncated:0}],
  ['negative truncated count',{phase:'result',candidates:[],truncated:-1}],
  ['fractional truncated count',{phase:'result',candidates:[],truncated:.5}],
  ['nonfinite truncated count',{phase:'result',candidates:[],truncated:NaN}],
  ['string truncated count',{phase:'result',candidates:[],truncated:'1'}],
])test(`malformed inference (${label}) cannot erase pending results in replace mode`,async()=>{
  const {c,run,images,workers}=runner('replace');run.targets=[images[0]];images[0].markers=[autoMarker('old')];images[0].detectionChecks=[{categoryId:'a',detectedAt:123,reviewed:false}];c.future.push({sentinel:1});const before=plain(images[0]);
  const pending=c.quickProcessImages(run);await new Promise(resolve=>setImmediate(resolve));reply(workers[0],result);await pending;
  assert.deepEqual(plain(images[0]),before);assert.equal(c.history.length,0);assert.equal(c.future.length,1);assert.equal(run.phase,'error');assert.equal(run.rows[0].error,'autoInvalidOutput');assert.equal(workers[0].terminated,1);
});
function ui(){
  // The UI consumes the photo-list selector; this fixture uses its all-photo view.
  const f=setup(),{c,run,category}=f,nodes=new Map();c.$=key=>{if(!nodes.has(key))nodes.set(key,{hidden:false,open:false,textContent:'',dataset:{},value:key==='#autoThreshold'?'0.05':key==='#autoBackend'?'wasm':key==='#quickMode'?'append':'fp32',focus(){},scrollIntoView(){},append(){},addEventListener(){},setAttribute(k,v){this[k]=String(v)}});return nodes.get(key)};
  c.autoBuiltinModel=c.autoState.model;c.matchingPhotos=()=>c.P.images;
  Object.assign(c,{activeCategory:()=>category,autoCurrentReference:()=>category.detectionReference,t:k=>k,document:{body:{},querySelector:()=>null,createElement:()=>({})},addEventListener(){},Toast:{hide(){},show(){}},cancelMarkerInteraction(){},pointers:new Map(),Worker:class{},OffscreenCanvas:class{},createImageBitmap(){},imageCache:new Map()});c.autoState.model.size=1;
  vm.runInContext(section('// QUICK:UI:BEGIN','// QUICK:UI:END'),c);return{...f,nodes};
}
test('quick UI locks the hidden toast as well as editor and mobile controls',()=>{
  const {c,run}=ui();c.run=run;vm.runInContext('quickState.run=run',c);c.renderQuickDetection();
  for(const key of ['#workspace','#mobileBar','#toast'])assert.equal(c.$(key).inert,true,key);
  vm.runInContext('quickState.run=null',c);c.renderQuickDetection();for(const key of ['#workspace','#mobileBar','#toast'])assert.equal(c.$(key).inert,false,key);
});
test('quick detection captures append mode and the current photo target at start',async()=>{
  const {c,images}=ui();let captured;c.quickProcessImages=async run=>captured=run;await c.startQuickDetection();
  assert.equal(captured.mode,'append');assert.equal(captured.targets.length,1);assert.equal(captured.targets[0],images[0]);
});
test('changing the selector after an all-photo run starts cannot change its captured replacement mode',async()=>{
  const {c,images}=ui();let release,captured;c.$('#quickMode').value='replace';c.quickProcessImages=async run=>{captured=run;await new Promise(resolve=>release=resolve)};
  const pending=c.startQuickDetection(true);c.$('#quickMode').value='append';
  assert.equal(captured.mode,'replace');assert.deepEqual(Array.from(captured.targets),images);release();await pending;
});

test('finished quick reports capture a fixed elapsed duration without serializing it into the project',async()=>{
  const {c}=ui();let now=1000,captured;c.Date={now:()=>now};c.quickProcessImages=async run=>captured=run;
  await c.startQuickDetection();assert.equal(captured.startedAt,1000);now=2750;c.finishQuickDetection(captured,'done');c.renderQuickDetection();
  assert.equal(captured.elapsedMs,1750);assert.ok(c.$('#quickProgressText').textContent.includes('quickElapsed'));
  now=9000;c.renderQuickDetection();assert.equal(captured.elapsedMs,1750);assert.equal(JSON.stringify(c.P).includes('elapsedMs'),false);
});
test('quick detection waits for an already-pending photo import instead of losing its Undo',async()=>{
  const {c}=ui(),png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAoAAAAKAAQAAAAAktvSOAAAASElEQVR4nO3BAQEAAACCIP+vbkhAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8GcqAAAFcBkuRAAAAAElFTkSuQmCC';
  let release,starts=0;c.fileToRecord=()=>new Promise(resolve=>release=resolve);c.MAX_IMAGES=30;c.MAX_PROJECT_BYTES=10000;c.MAX_FILE_BYTES=35*1024*1024;c.atob=atob;c.showWorkspace=()=>{};c.switchImage=async()=>{};
  c.P.images.forEach(im=>Object.assign(im,{dataUrl:png,width:640,height:640}));Object.assign(c.P.categories[0].detectionReference,{version:1,sourceName:'reference.png',dataUrl:png});
  vm.runInContext(section('function validateProject(','function cloneLight(')+section('async function addFiles(','async function switchImage('),c);c.quickProcessImages=async()=>{starts++};
  const importing=c.addFiles([{type:'image/jpeg'}]);await c.startQuickDetection();assert.equal(starts,0);assert.equal(vm.runInContext('quickState.run',c),null);
  release({id:'four',dataUrl:png,width:640,height:640,byteSize:129,markers:[],adjustments:{}});await importing;assert.equal(c.P.images.length,4);assert.equal(c.P.images[3].id,'four');await c.startQuickDetection();assert.equal(starts,1);
});
test('cancelling during reference bitmap creation closes both bitmaps and never starts a worker',async()=>{
  const {c,run,images,workers,bitmaps}=runner();let release;
  c.createImageBitmap=async image=>{const b={closed:0,close(){this.closed++}};bitmaps.push(b);if(image.src==='ref')await new Promise(resolve=>release=resolve);return b};
  const pending=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));run.cancelInference();await assert.rejects(pending,/autoCancelled/);
  release();await new Promise(resolve=>setImmediate(resolve));assert.equal(workers.length,0);assert.deepEqual(bitmaps.map(b=>b.closed),[1,1]);
});
test('cancelling an active headless worker ignores late results and cleans resources',async()=>{
  const {c,run,images,workers,revoked}=runner(),pending=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));
  const w=workers[0];run.cancelInference();await assert.rejects(pending,/autoCancelled/);reply(w,{phase:'result',candidates:[box()]});
  assert.equal(w.terminated,1);assert.deepEqual(revoked,[w.url]);assert.equal(images[0].markers.length,0);
});

test('capture high accuracy for the run and send the correct region on each photo',async()=>{
  const uiRun=ui();let captured;
  uiRun.c.$('#highDetail').checked=true;
  uiRun.c.quickProcessImages=async run=>{captured=run};
  await uiRun.c.startQuickDetection('filtered');
  uiRun.c.$('#highDetail').checked=false;
  assert.equal(captured.highDetail,true);
  const {c,run,images,workers}=runner('replace');
  run.highDetail=true;images[0].detectionRegion={x:.1,y:.2,w:.6,h:.4};
  images[1].markers=[autoMarker('keep')];
  const batch=c.quickProcessImages(run);
  await new Promise(resolve=>setImmediate(resolve));const w=workers[0];
  assert.equal(w.data.highDetail,true);assert.deepEqual(w.data.region,images[0].detectionRegion);
  reply(w,{phase:'result',candidates:[box()]});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(w.data.region,undefined);assert.equal(w.data.highDetail,true);
  reply(w,{phase:'processing',pass:4,passes:5});
  assert.equal(run.pass,4);assert.equal(run.passes,5);
  c.finishQuickDetection(run,'cancelled');await batch;
  assert.equal(images[1].markers[0].id,'keep');assert.equal(images[0].markers.length,1);
  assert.equal(c.history.length,1);c.undo();assert.equal(c.P.images[0].markers.length,0);
});

test('older multi-source work rebuilds the inference pixels and mask together without overwriting the saved reference',async()=>{
  const {c,run,images,workers}=runner(),fresh=[box(.5)];
  run.reference.sources=[{},{}];const before=plain(run.reference);
  c.loadReferenceSources=async ref=>ref.sources;
  c.examplePrompt=pages=>({image:{src:'recomposed'},examples:fresh});
  const task=c.quickInferImage(run,images[0]);await new Promise(resolve=>setImmediate(resolve));
  const w=workers[0];assert.equal(w.data.referenceBitmap.image.src,'recomposed');
  assert.equal(w.data.examples,fresh);assert.equal(w.data.refineExamples,true);assert.deepEqual(plain(run.reference),before);
  reply(w,{phase:'result',candidates:[]});await task;c.finishQuickDetection(run,'done');
});

test('a small tile detection keeps its true size in the original photo',()=>{
  const {c,run,images}=setup();run.highDetail=true;
  const im=images[0];im.detectionRegion={x:.1,y:.2,w:.1,h:.2};
  const tiny={x:.15,y:.25,w:.0002,h:.0004,score:.80};
  assert.equal(c.quickCommitResult(run,im,[tiny]).added,1);
  assert.equal(im.markers[0].w,tiny.w);assert.equal(im.markers[0].h,tiny.h);
  assert.equal(c.quickCommitResult(run,im,[tiny]).duplicates,1);
  assert.throws(()=>c.quickCommitResult(run,im,[{...tiny,w:.00001}]),/autoInvalidOutput/);
});

test('preview maps 0, 50 and 100 to the three presets and includes exact threshold scores',()=>{
  const {c,images}=setup();
  const pool=c.previewCandidates({candidates:[{...box(),score:.01},{...box(.4),score:.25},{...box(.7),score:.05}]},images[0],false);
  let last=1;
  for(let level=0;level<=100;level++){
    const score=c.sensitivityThreshold(level);assert.ok(score<last&&score>=.01);last=score;
  }
  for(const [level,score,n] of [[0,.25,1],[50,.05,2],[100,.01,3]]){
    assert.equal(c.sensitivityThreshold(level),score);
    assert.equal(c.previewSelection(pool,level,new Set()).add.length,n);
  }
});
test('preview filters existing and overlapping boxes once, retains hidden exclusions, and matches direct filtering',()=>{
  const {c,images}=setup(),im=images[0];
  im.markers=[{shape:'point',categoryId:'other',x:.15,y:.3}];
  im.detectionRegion={x:0,y:0,w:.8,h:1};
  const candidates=[box(),{...box(.32),score:.09},{...box(.33),score:.08},{...box(.6),score:.02},{...box(.84),score:.01}];
  const before=plain(im),pool=c.previewCandidates({candidates,truncated:2},im,false);
  assert.equal(pool.truncated,2);
  for(let i=0;i<=100;i++){
    const direct=c.autoFilter(candidates.filter(b=>b.score>=c.sensitivityThreshold(i)),im.markers,im.detectionRegion);
    assert.deepEqual(plain(c.previewSelection(pool,i,new Set()).add),plain(direct.accepted));
  }
  const excluded=new Set([candidates[1]]);
  assert.deepEqual(plain(c.previewSelection(pool,100,excluded)),{add:[candidates[3]],duplicates:1,excluded:1,found:3});
  assert.deepEqual(plain(c.previewSelection(pool,0,excluded)),{add:[],duplicates:1,excluded:0,found:1});
  assert.deepEqual(plain(c.previewSelection(pool,50,excluded)),{add:[],duplicates:1,excluded:1,found:2});
  assert.deepEqual(plain(im),before);assert.equal(c.history.length,0);
});
test('preview rejects malformed scores and oversized or incomplete worker messages',()=>{
  const {c,images}=setup();
  for(const score of [NaN,Infinity,.009,1.01,'0.8',undefined]){
    assert.throws(()=>c.previewCandidates({candidates:[box(),{...box(.4),score}]},images[0],false),/autoInvalidOutput/);
  }
  for(const result of [{},{candidates:[],truncated:-1},{candidates:Array(1001).fill(box())}]){
    assert.throws(()=>c.previewCandidates(result,images[0],false),/autoInvalidOutput/);
  }
});
test('preview commits the chosen type and sensitivity with the markers in one Undo entry',()=>{
  const {c,run,images,category}=setup(),image=images[0];
  c.P.categories.push({id:'b',visible:true});c.activeCategoryId='b';
  category.detectionSensitivity=0;category.visible=false;
  run.preview={image,markers:image.markers,rotation:0,type:{level:73}};
  assert.equal(c.quickCommitResult(run,image,[box()]).added,1);
  assert.equal(c.activeCategoryId,'a');assert.equal(category.visible,true);assert.equal(category.detectionSensitivity,73);
  assert.equal(c.history.length,1);assert.equal(c.quickRunCurrent(run),true);
  c.undo();assert.equal(c.P.categories[0].detectionSensitivity,0);assert.equal(image.markers.length,0);
  c.redo();assert.equal(c.P.categories[0].detectionSensitivity,73);assert.equal(image.markers.length,1);
});
for(const changed of ['photo','region','markers','rotation'])test('preview cannot add stale boxes after a change to '+changed,()=>{
  const {c,run,images}=setup(),image=images[0];
  run.preview={image,markers:image.markers,rotation:0,type:{level:40}};
  if(changed==='photo')c.activeImageId=images[1].id;
  if(changed==='region')image.detectionRegion={x:0,y:0,w:.5,h:.5};
  if(changed==='markers')image.markers=[];
  if(changed==='rotation')image.adjustments.rotation=90;
  assert.equal(c.quickCommitResult(run,image,[box()]).added,0);
  assert.equal(c.history.length,0);assert.equal(run.category.detectionSensitivity,undefined);
});

function missedPreview(run,im,boxes=[box()]){
  run.preview={image:im,markers:im.markers,rotation:im.adjustments.rotation,region:im.detectionRegion,
    type:{level:50},miss:{boxes,editing:false}};
}
test('missed prompts use the current photo and temporary boxes even with a saved reference',async()=>{
  const {c,run,images,bitmaps,workers}=runner(),im=images[0],category=run.category,ref=category.detectionReference;
  missedPreview(run,im,[box(.4)]);
  const pending=c.quickInferImage(run,im);await new Promise(resolve=>setImmediate(resolve));
  const worker=workers[0];
  assert.deepEqual(worker.data.examples,[box(.4)]);assert.equal(worker.data.bitmap.image.src,im.dataUrl);
  assert.equal(worker.data.referenceBitmap,undefined);assert.equal(worker.data.refineExamples,undefined);assert.equal(bitmaps.length,1);
  assert.equal(worker.transfers.length,4);assert.ok(!worker.transfers.includes(undefined));
  reply(worker,{phase:'result',candidates:[]});await pending;
  assert.equal(category.detectionReference,ref);assert.equal(c.history.length,0);
  run.cancelInference();assert.equal(worker.terminated,1);
});
test('missed picker rejects duplicate, invalid, fourth and out-of-area examples without changing work',()=>{
  const {c,images}=setup(),im=images[0];im.detectionRegion={x:.1,y:.1,w:.68,h:.7};
  im.markers=[{shape:'point',x:.15,y:.25,categoryId:'hidden'},autoMarker('other',.32,{categoryId:'other'})];
  assert.equal(c.missedBoxError(im,[],box()),'missDuplicate');
  assert.equal(c.missedBoxError(im,[],box(.33)),'missDuplicate');
  assert.equal(c.missedBoxError(im,[box(.55)],box(.56)),'missDuplicate');
  assert.equal(c.missedBoxError(im,[],box(.8)),'missOutside');
  assert.equal(c.missedBoxError(im,[],{...box(.5),h:.001}),'missSmall');
  assert.equal(c.missedBoxError(im,[],box(.52)),'');
  assert.equal(c.missedBoxError(im,[box(),box(.3),box(.5)],box(.7)),'missLimit');
  for(const boxes of [[],[box()],[box(.8)],[box(.5),box(.5)],[box(),box(.3),box(.5),box(.7)]]){
    assert.throws(()=>c.checkedMissedBoxes(im,boxes),/autoInvalidOutput/);
  }
  assert.equal(c.history.length,0);assert.equal(im.markers.length,2);
});
test('tap size prefers nearby same-type boxes, then saved source proportions or a square in photo pixels',()=>{
  const {c,images,category}=setup(),im=images[0];im.width=960;im.height=640;
  im.markers=[autoMarker('left',.15),autoMarker('right',.64,{w:.3}),autoMarker('other',.45,{w:.12,categoryId:'b'})];
  const a=c.missedTapBox(im,category,.01,.01),b=c.missedTapBox(im,category,.99,.99);
  assert.equal(a.w,.15);assert.equal(a.x,0);assert.equal(b.w,.3);assert.equal(b.x+b.w,1);assert.equal(b.y+b.h,1);
  im.markers=[];category.detectionReference.sources=[{examples:[box()],frame:{w:1,h:.5}}];
  assert.equal(c.missedTapBox(im,category,.5,.5).h,.4);
  delete category.detectionReference;
  const square=c.missedTapBox(im,category,.5,.5);
  assert.ok(Math.abs(square.w*im.width-square.h*im.height)<1e-9);
});
test('missed-item review adds examples first, filters overlaps and protects manual boxes on future replacement',()=>{
  const {c,run,images,category}=setup(),im=images[0];category.detectionSensitivity=77;
  const ref=category.detectionReference;im.markers=[{shape:'point',id:'manual',categoryId:'other',x:.14,y:.24,order:1}];
  const before=plain(im),examples=[box(.32)],extra=box(.58),excluded=box(.79);
  missedPreview(run,im,examples);
  const pool=c.previewCandidates({candidates:[box(),box(.33),extra,excluded]},im,false,examples);
  const selection=c.previewSelection(pool,50,new Set([excluded]));
  assert.deepEqual(plain(selection.add),[extra]);assert.equal(selection.duplicates,2);assert.equal(selection.excluded,1);
  assert.deepEqual(plain(im),before);assert.equal(c.history.length,0);
  const applied=c.quickCommitResult(run,im,selection.add);
  assert.equal(applied.added,2);assert.equal(im.markers.length,3);assert.equal(im.completed,false);
  assert.equal(im.markers[1].x,.32);assert.equal(im.markers[1].autoReplaceable,undefined);assert.equal(im.markers[2].autoReplaceable,true);
  assert.equal(category.detectionSensitivity,77);assert.equal(category.detectionReference,ref);
  assert.equal(c.history.length,1);c.undo();assert.deepEqual(plain(im),before);c.redo();assert.equal(im.markers.length,3);
  const next={...run,category:c.P.categories[0],mode:'replace',preview:null,historyStarted:false};c.quickState.run=next;
  assert.equal(c.quickCommitResult(next,im,[]).removed,1);assert.equal(im.markers.length,2);assert.equal(im.markers[1].x,.32);
});
test('manual additions work with no matches, while editing, malformed output and stale sources cannot commit',()=>{
  for(const phase of ['editing','replace','error','changed','done']){
    const {c,run,images}=setup(),im=images[0];missedPreview(run,im,[box(),box(.4),box(.7)]);
    if(phase==='editing')run.preview.miss.editing=true;
    if(phase==='replace')run.mode='replace';
    if(phase==='changed')im.dataUrl='replaced';
    if(['editing','replace','error'].includes(phase)){
      assert.throws(()=>c.quickCommitResult(run,im,phase==='error'?[{...box(),w:-1}]:[]),/autoInvalidOutput/);
    }else c.quickCommitResult(run,im,[]);
    assert.equal(c.history.length,phase==='done'?1:0);
    assert.equal(im.markers.length,phase==='done'?3:0);
    assert.ok(im.markers.every(m=>!m.autoReplaceable));
  }
});

test('exclusions require overlap and sufficient evidence for the selected strength',()=>{
  const {c}=setup(),p=[box(),box(.5)];
  const n=score=>[{...box(.11),score}];
  assert.deepEqual(plain(c.filterExclusionMatches(p,n(.9),0)),p);
  assert.deepEqual(plain(c.filterExclusionMatches(p,n(.9),1)),[p[1]]);
  assert.deepEqual(plain(c.filterExclusionMatches(p,n(.4),1)),p);
  assert.deepEqual(plain(c.filterExclusionMatches(p,n(.4),2)),[p[1]]);
  assert.deepEqual(plain(c.filterExclusionMatches(p,[box(.2)],2)),p);
  assert.equal(c.filterExclusionMatches([{...box(),score:.01}],n(.02),1).length,1);
  assert.throws(()=>c.filterExclusionMatches(p,n(.9),-1),/autoInvalidOutput/);
});
test('comparison pairs each area once even if the totals agree',()=>{
  const {c}=setup(),before=[box(),box(.6)],after=[box(.11),box(.12)];
  const delta=c.feedbackDifference(before,after);
  assert.deepEqual(plain(delta.same),[after[0]]);
  assert.deepEqual(plain(delta.added),[after[1]]);
  assert.deepEqual(plain(delta.removed),[before[1]]);
});
test('both prompts share one worker and keep separate embeddings across photos with different regions',async()=>{
  const {c,run,images,workers}=runner();
  run.exclusion=run.category.detectionExclusion={strength:1,reference:{dataUrl:'neg',examples:[box()]}};
  images[1].detectionRegion={x:0,y:0,w:.7,h:.5};
  for(const i of [0,1]){
    const pending=c.quickInferImage(run,images[i]);
    await new Promise(resolve=>setImmediate(resolve));
    const worker=workers[0],small={...box(.5),h:i ? .002 : .2};
    assert.equal(worker.data.promptId,0);assert.equal(worker.data.threshold,.05);
    assert.equal(worker.data.refineExamples,i?undefined:true);
    assert.equal(worker.data.referenceBitmap?.image.src,i?undefined:'ref');
    reply(worker,{phase:'result',candidates:[box(),small],truncated:2});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(worker.data.promptId,1);assert.equal(worker.data.threshold,.01);
    assert.equal(worker.data.refineExamples,i?undefined:false);
    assert.equal(worker.data.referenceBitmap?.image.src,i?undefined:'neg');
    reply(worker,{phase:'result',candidates:[box()],truncated:1});
    const result=await pending;
    assert.deepEqual(plain(result.candidates),[small]);assert.equal(result.truncated,3);
  }
  run.cancelInference();assert.equal(workers.length,1);assert.equal(workers[0].terminated,1);
});
test('an interrupted or malformed exclusion scan cannot replace counted objects',async()=>{
  for(const cancel of [true,false]){
    const {c,run,images,workers}=runner('replace');
    run.exclusion=run.category.detectionExclusion={strength:1,reference:{dataUrl:'neg',examples:[box()]}};
    images[0].markers=[autoMarker('prior')];const before=plain(images);
    const done=c.quickProcessImages(run);
    await new Promise(resolve=>setImmediate(resolve));
    reply(workers[0],{phase:'result',candidates:[box()]});
    await new Promise(resolve=>setImmediate(resolve));
    if(cancel)c.finishQuickDetection(run,'cancelled');
    else reply(workers[0],{phase:'result',candidates:[{...box(),score:NaN}]});
    await done;
    assert.deepEqual(plain(images),before);assert.equal(c.history.length,0);
    assert.equal(run.phase,cancel?'cancelled':'error');
  }
});
function correction(){
  const {c,run,images,category}=setup(),im=images[0];
  im.markers=[autoMarker('false'),autoMarker('keep',.35)];
  missedPreview(run,im,[box(.55)]);
  const feedback=run.preview.feedback={extra:[],rejected:new Set([im.markers[0]]),
    target:{image:images[1],region:images[1].detectionRegion,rotation:0}};
  run.exclusion=undefined;
  c.validateProject=()=>{};
  return {c,run,images,category,im,feedback};
}
test('a single undo restores the type, corrected marks and completed status without touching the comparison photo',()=>{
  const {c,run,images,category,im,feedback}=correction(),before=plain(c.P);
  feedback.extra=[box(.78)];feedback.fromRecheck=true;
  const good={examples:[box(),box(.55)]},bad={strength:2,reference:{examples:[box()]}};
  c.commitFeedback(run,good,bad);
  assert.equal(c.history.length,1);assert.equal(im.completed,false);assert.equal(im.detectionChecks.length,1);
  assert.equal(im.markers.length,3);assert.equal(im.markers[0].id,'keep');
  assert.equal(im.markers[1].autoReplaceable,undefined);assert.equal(im.markers[2].autoReplaceable,true);
  assert.deepEqual(plain(images[1]),before.images[1]);
  assert.equal(category.detectionReference,good);assert.equal(category.detectionExclusion,bad);
  const after=plain(im);
  c.undo();assert.deepEqual(plain(images),before.images);assert.deepEqual(plain(c.P.categories),before.categories);
  c.redo();assert.deepEqual(plain(im),after);assert.deepEqual(plain(c.P.categories[0].detectionExclusion),bad);
});
test('only eligible unedited detections can be excluded, and failed validation has no side effects',()=>{
  for(const fault of ['manual','flagged','other','point','area','tooMany','stale','setting','size']){
    const {c,run,images,im,feedback,category}=correction(),m=im.markers[0];
    if(fault==='manual')delete m.autoReplaceable;
    if(fault==='flagged')m.needsReview=true;
    if(fault==='other')m.categoryId='b';
    if(fault==='point')m.shape='point';
    if(fault==='area')run.preview.region=im.detectionRegion={x:.3,y:0,w:.7,h:.7};
    if(fault==='tooMany')for(const i of [1,2,3]){const b=autoMarker('extra'+i);im.markers.push(b);feedback.rejected.add(b)}
    if(fault==='stale')images[1].adjustments.rotation=90;
    if(fault==='setting')category.detectionExclusion={strength:1,reference:{}};
    if(fault==='size')c.validateProject=()=>{throw new Error('invalidProject')};
    const before=plain(c.P);
    assert.throws(()=>c.commitFeedback(run,{examples:[box()]}),/autoInvalidOutput|autoCancelled|invalidProject/,fault);
    assert.deepEqual(plain(c.P),before);assert.equal(c.history.length,0);
  }
});

test('accuracy uses the active type, original coordinates and inclusive region centers',()=>{
  const {c,category,images:[im]}=setup();
  im.adjustments.rotation=90;im.detectionRegion={x:.2,y:0,w:.4,h:.4};
  const point={shape:'point',categoryId:'a',x:.2,y:.4};
  im.markers=[point,autoMarker('inside',.4),autoMarker('outside',.1),autoMarker('other',.3,{categoryId:'b'})];
  assert.deepEqual(plain(c.accuracyTruth(im,category)),[point,im.markers[1]]);
});
test('accuracy pairs detections one to one, including a shared point requiring reassignment',()=>{
  const {c}=setup(),row={truth:[.21,.12].map(x=>({shape:'point',x,y:.25}))};
  const first=box(),second={...box(.2),score:.04},extra=box(.6);
  row.pools=c.accuracyPools(row,[second,extra,first,{...first}],null,false);
  assert.equal(row.pools.size,1);
  const config={level:100,strength:-1};
  assert.deepEqual(plain(c.accuracyScore(row,config)),{n:3,good:2,miss:0,bad:1,edits:1});
  const marks=c.accuracyMarks(row,config);
  assert.equal(marks[0].box,second);assert.equal(marks[1].box,first);assert.equal(marks[2].box,extra);
  assert.equal(c.accuracyBest([row],{level:50,strength:-1}).level,57);
});
test('accuracy treats a displaced prediction as both a miss and a false positive at equal totals',()=>{
  const {c}=setup(),row={truth:[box()]},config={level:50,strength:-1};
  row.pools=c.accuracyPools(row,[box(.17)],null,false);
  assert.deepEqual(plain(c.accuracyTotals([row],config)),{good:0,miss:1,bad:1,edits:2});
  assert.deepEqual(plain(c.accuracyMarks(row,config).map(m=>m.kind)),['miss','bad']);
  assert.deepEqual(plain(c.accuracyBest([row],config)),config);
});
test('all 404 scores respect normal detection order, region, duplicate and exclusion rules',()=>{
  const {c}=setup(),row={truth:[box()],region:{x:0,y:0,w:.8,h:1}};
  const pos=[.25,.05,.03,.01].map((score,i)=>({...box([.1,.12,.6,.84][i]),score}));
  const neg=[{...box(.1),score:.15},{...box(.6),score:.04}];
  row.pools=c.accuracyPools(row,pos,neg,false);
  assert.equal(row.pools.size,4);
  for(let level=0;level<=100;level++)for(let strength=-1;strength<=2;strength++){
    const visible=pos.filter(b=>b.score>=c.sensitivityThreshold(level));
    const filtered=strength<0?visible:c.filterExclusionMatches(visible,neg,strength);
    const direct=c.autoFilter(filtered,[],row.region).accepted;
    const count=c.accuracyScore(row,{level,strength});
    assert.equal(count.n,direct.length);
    assert.equal(count.good,direct.filter(b=>b.x<.5).length);
    assert.equal(count.edits,row.truth.length+direct.length-2*count.good);
  }
});
test('recommendations aggregate photos, break equal-fix ties by misses and keep the nearest setting',()=>{
  const {c}=setup(),base={level:50,strength:-1},positive={truth:[box()]},empty={truth:[]};
  const detection={...box(),score:.04};
  for(const row of [positive,empty])row.pools=c.accuracyPools(row,[detection],[],false);
  assert.deepEqual(plain(c.accuracyBest([positive,empty],base)),{level:57,strength:-1});
  assert.deepEqual(plain(c.accuracyBest([positive,empty,empty],base)),base);
  positive.pools=c.accuracyPools(positive,[box(),box(.6)],[box(.6)],false);
  assert.deepEqual(plain(c.accuracyBest([positive],base)),{level:50,strength:1});
});
test('partial or invalid scans cannot drive accuracy recommendations',()=>{
  const {c,images:[image]}=setup();
  assert.throws(()=>c.accuracyCandidates({truncated:1,candidates:[]},image),/acLimit/);
  for(const b of [null,{...box(),score:NaN},{...box(),score:.009},box(.95)]){
    assert.throws(()=>c.accuracyCandidates({truncated:0,candidates:[b]},image),/autoInvalidOutput/);
  }
});
function accuracyRun(){
  const f=setup(),{c,run,category,images:[im,target]}=f;
  c.imageHasPendingReview=image=>image.markers.some(m=>m.needsReview);
  c.validateProject=()=>{};
  run.exclusion=category.detectionExclusion={reference:{examples:[box()]},strength:1};
  target.markers=[autoMarker('one')];
  const row={image:target,markers:target.markers,truth:target.markers,rotation:0};
  row.pools=c.accuracyPools(row,[box()],[],false);
  run.preview={image:im,markers:im.markers,rotation:0,ac:{ready:true,rows:[row],selected:[row],
    next:{level:81,strength:-1},base:{level:50,strength:1}}};
  return f;
}
test('apply only changes the current type, keeps disabled examples and is one undo/redo',()=>{
  const {c,run,category}=accuracyRun(),before=plain(c.P);
  assert.equal(c.applyAccuracy(run),true);
  const updated=c.P.categories[0];
  assert.equal(updated.detectionExclusion.disabled,true);
  assert.equal(updated.detectionExclusion.reference,category.detectionExclusion.reference);
  assert.equal(updated.detectionSensitivity,81);
  assert.equal(c.history.length,1);assert.deepEqual(plain(c.P.images),before.images);
  c.undo();assert.deepEqual(plain(c.P.categories),before.categories);
  c.redo();assert.deepEqual(plain(c.P.categories[0]),plain(updated));
  assert.deepEqual(plain(c.withExclusionStrength(updated.detectionExclusion,1)),before.categories[0].detectionExclusion);
});
test('stale, unchanged, incomplete or invalid accuracy runs cannot update settings',()=>{
  for(const change of [
    (c,r,im)=>im.markers=[], (c,r,im)=>im.completed=false, (c,r,im)=>im.markers[0].needsReview=true,
    (c,r,im)=>im.adjustments.rotation=90, (c,r,im)=>im.detectionRegion=box(),
    (c,r)=>r.category.detectionSensitivity=51,(c,r)=>r.category.detectionExclusion={},
    (c,r)=>r.preview.ac.ready=false,(c,r)=>r.preview.ac.next=r.preview.ac.base,
    (c,r)=>r.preview.ac.next.level=101,(c,r)=>c.activeCategoryId='b'
  ]){
    const {c,run,images}=accuracyRun();change(c,run,images[1]);
    assert.equal(c.applyAccuracy(run),false);assert.equal(c.history.length,0);
  }
  const {c,run}=accuracyRun();
  c.validateProject=()=>{throw new Error('invalid')};
  assert.throws(()=>c.applyAccuracy(run),/invalid/);assert.equal(c.history.length,0);
});
test('turning exclusion off preserves its reference and avoids the extra inference pass',async()=>{
  const {c,run,images}=runner(),calls=[];
  run.exclusion=run.category.detectionExclusion={strength:2,reference:{dataUrl:'old'},disabled:true};
  c.inferPrompt=async(r,im,ref)=>{calls.push(ref);return {candidates:[box()],truncated:0}};
  const result=await c.quickInferImage(run,images[0]);
  assert.deepEqual(calls,[run.reference]);assert.equal(result.candidates.length,1);
});

function colorFixture(c){
  const color=v=>Array(15).fill(v);
  const candidates=[.9,.8,.7,.20,.15].map((score,i)=>({...box(.02+.19*i),w:i===4?.15:.10,h:.10,score}));
  const positive={candidates,profiles:[color(30)],colors:[30,30,30,30,0].map(color),truncated:0};
  const negative={candidates:[{...candidates[3],score:.11}],profiles:[color(0)],truncated:0};
  const filter=(strength=2)=>c.filterExclusionMatches(candidates,negative.candidates,strength,c.exclusionAppearance(positive,negative));
  return {positive,negative,candidates,filter,color};
}
test('High protects similar objects and suppresses only distinct lower-confidence outliers',()=>{
  const {c}=setup(),{positive,negative,candidates,filter}=colorFixture(c);
  const before=structuredClone({positive,negative});
  for(const level of [0,1])assert.deepEqual(plain(filter(level)),candidates);
  assert.deepEqual(plain(filter()),candidates.slice(0,4));
  assert.deepEqual({positive,negative},before);
  // Never bring back a candidate already rejected at Medium.
  negative.candidates[0].score=.5;
  assert.deepEqual(plain(filter()),candidates.slice(0,3));
  // Distinct colors can help even when there is no matching negative model box.
  negative.candidates=[];
  assert.deepEqual(plain(filter()),candidates.slice(0,4));
  assert.deepEqual(plain(c.filterExclusionMatches(candidates,[],2)),candidates);
});
test('High falls back to score matching with insufficient evidence, tiny boxes or ambiguous references',()=>{
  for(const change of [
    ({positive})=>positive.colors[0]=null,
    ({candidates})=>candidates[2].score=.24,
    ({positive,color})=>positive.profiles.push(color(6)),
    ({negative,color})=>negative.profiles.push(color(28)),
    ({candidates})=>candidates[1].w=.16,
    ({positive})=>positive.colors.pop()
  ]){
    const {c}=setup(),d=colorFixture(c);change(d);
    assert.deepEqual(plain(d.filter()),d.candidates.filter((_,i)=>i!==3));
  }
  for(const change of [
    ({positive})=>positive.colors[4]=null,
    ({candidates})=>candidates[4].w=.10,
    ({candidates})=>{candidates[4].score=.52;candidates[3].score=.6},
    ({positive,color})=>positive.colors[4]=color(20)
  ]){
    const {c}=setup(),d=colorFixture(c);change(d);
    assert.ok(d.filter().includes(d.candidates[4]));
  }
});
test('High uses the same score prefixes for direct counts, comparison, sensitivity and accuracy',()=>{
  const {c}=setup(),{positive,negative,candidates}=colorFixture(c);
  vm.runInContext(section('function feedbackResult(','function selectedFeedback('),c);
  const ref={},exclude={},cache=new Map([[ref,positive],[exclude,negative]]);
  const before=c.feedbackResult({cache,target:{}},ref,{reference:exclude,strength:2});
  const context=c.exclusionAppearance(positive,negative);
  const pools=c.accuracyPools({truth:[]},candidates,negative.candidates,false,context);
  assert.deepEqual(plain(before),candidates.slice(0,4));
  const preview=c.previewCandidates({candidates:before},{markers:[]},false);
  for(let level=0;level<=100;level++){
    const visible=candidates.filter(b=>b.score>=c.sensitivityThreshold(level));
    const direct=c.filterExclusionMatches(visible,negative.candidates,2,context);
    const pool=pools.get(2);
    assert.deepEqual(plain(pool.boxes.slice(0,pool.levels[level].n)),plain(direct));
    assert.deepEqual(plain(c.previewSelection(preview,level,new Set()).add),plain(direct));
  }
});
test('only High requests color data on direct runs and never persists it on markers',async()=>{
  for(const strength of [0,1,2]){
    const {c,run,images,workers}=runner();
    const {positive,negative}=colorFixture(c);
    run.exclusion=run.category.detectionExclusion={strength,reference:{examples:[box()],dataUrl:'exclude'}};
    const pending=c.quickInferImage(run,images[0]);
    await new Promise(resolve=>setImmediate(resolve));
    const worker=workers[0];
    assert.equal(worker.data.appearance,strength===2?'positive':undefined);
    reply(worker,{phase:'result',...positive});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(worker.data.appearance,strength===2?'negative':undefined);
    reply(worker,{phase:'result',...negative});
    const result=await pending;
    c.quickCommitResult(run,images[0],result.candidates);
    assert.equal(images[0].markers.length,strength===2?4:5);
    assert.doesNotMatch(JSON.stringify(c.P),/profiles|colors|appearance/);
    run.cancelInference();
  }
});
