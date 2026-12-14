const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

// Reuse the scoped workflow fixture: it loads the real quick detection and
// workspace code, including translations, from each source/release variant.
const harness=fs.readFileSync(path.join(__dirname,'test-scoped-review.cjs'),'utf8').split("test('filtered run snapshots")[0];
const context={require,__dirname,process,console,structuredClone,Buffer};
vm.runInNewContext(harness+'\nglobalThis.makeFixture=fixture; globalThis.workflow=section("// QUICK:CORE:BEGIN","// QUICK:CORE:END");globalThis.geometry=section("function toDisplayNorm(","function canvasCssSize(")+section("function screenToOriginal(","function originalToScreen(");',context);
function fixture(){
  const f=context.makeFixture(),{c}=f;
  c.activeCategory=()=>c.P?.categories.find(category=>category.id===c.activeCategoryId)||null;
  c.autoCurrentReference=()=>c.activeCategory()?.detectionReference||null;
  c.addFiles=function(){};c.addFiles.pending=0;
  c.autoBuiltinModel=c.autoState.model;
  c.openAutoDetection=()=>{f.calls.setup=(f.calls.setup||0)+1};
  c.quickProcessImages=async run=>{f.calls.detection=(f.calls.detection||[]).concat(run)};
  for(const selector of ['#workspaceDetect','#autoOpen','#quickCurrent','#quickAll','#quickFiltered'])f.$(selector).click=function(){if(!this.disabled)return this.onclick?.()};
  c.renderAll();return f;
}
function blocked($,selectors){
  for(const selector of selectors){assert.equal($(selector).disabled,true,selector+' must be disabled');assert.ok($(selector).title?.trim(),selector+' must explain why it is unavailable');}
}
function visibleReason($){
  assert.equal($('#workspaceDetectionHint').hidden,false);
  assert.ok($('#workspaceDetectionHint').textContent.trim(),'photo view needs a visible explanation');
  assert.ok($('#quickReferenceHint').textContent.trim(),'inspector needs a visible explanation');
}

test('photo import start synchronizes toolbar detection without waiting for a full workspace render',()=>{
  const {c,$}=fixture();assert.equal($('#workspaceDetect').disabled,false);
  c.addFiles.pending=1;c.quickSync();
  blocked($,['#workspaceDetect','#quickCurrent','#quickAll','#quickFiltered']);visibleReason($);
  assert.equal($('#workspaceDetectionHint').textContent,c.t('quickWaitingPhotos'));
});

test('photo import completion releases a toolbar disabled during the import',()=>{
  const {c,$}=fixture();c.addFiles.pending=1;c.renderAll();assert.equal($('#workspaceDetect').disabled,true);
  c.addFiles.pending=0;c.quickSync();
  for(const selector of ['#workspaceDetect','#quickCurrent','#quickAll','#quickFiltered'])assert.equal($(selector).disabled,false,selector);
  assert.equal($('#workspaceDetectionHint').hidden,true);
});

test('photo import completion releases the panel opener without a resize or unrelated full render',()=>{
  const {c,$}=fixture();c.setWorkspaceOpen(false);c.addFiles.pending=1;c.renderAll();
  assert.equal($('#mobileReviewToggle').disabled,true);assert.equal($('#workspaceInspector').hidden,true);
  c.addFiles.pending=0;c.quickSync();
  assert.equal($('#mobileReviewToggle').disabled,false,'the import finally refresh must release panel navigation too');
  assert.equal($('#photoPosition').disabled,false,'the photo list must open immediately after an import');
  $('#mobileReviewToggle').onclick();assert.equal($('#workspaceInspector').hidden,false);
});

test('missing reference offers actionable setup for the selected category instead of a disabled detection dead end',()=>{
  const {c,$,category}=fixture();category.name='Small steel tubes';delete category.detectionReference;c.quickSync();
  blocked($,['#quickAll','#quickFiltered']);
  for(const selector of ['#workspaceDetect','#quickCurrent']){assert.equal($(selector).disabled,false,selector);assert.equal($(selector).textContent,c.t(selector==='#workspaceDetect'?'photoSetupCount':'quickSetup'));}
  assert.equal($('#autoOpen').disabled,false);assert.equal($('#autoOpen').textContent,c.t('quickAddExamples'));
  assert.ok($('#quickReferenceHint').textContent.includes(category.name));
});

test('switching categories and changing references refreshes the action labels without modifying work',()=>{
  const {c,$,category}=fixture(),reference=category.detectionReference;
  c.P.categories.push({id:'b',name:'Washers'});c.activeCategoryId='b';c.quickSync();
  blocked($,['#quickAll']);assert.ok($('#quickReferenceHint').textContent.includes('Washers'));
  assert.equal($('#workspaceDetect').disabled,false);assert.equal($('#workspaceDetect').textContent,c.t('photoSetupCount'));
  c.activeCategoryId=category.id;c.quickSync();assert.equal($('#workspaceDetect').textContent,c.t('photoAutoCount'));
  delete category.detectionReference;c.quickSync();assert.equal($('#workspaceDetect').textContent,c.t('photoSetupCount'));
  category.detectionReference=reference;const before=JSON.stringify(c.P);c.quickSync();
  assert.equal($('#workspaceDetect').disabled,false);assert.equal($('#workspaceDetectionHint').hidden,true);
  assert.equal($('#autoOpen').textContent,c.t('quickEditExamples'));
  assert.equal(JSON.stringify(c.P),before);assert.equal(c.history.length,0);
  assert.ok($('#quickReferenceHint').textContent.includes(c.t('quickReference',{type:category.name,count:reference.examples.length})));
});

for(const selector of ['#quickCurrent'])test(`${selector} opens the example editor when unregistered and directly detects after registration`,async()=>{
  const {c,$,category,calls}=fixture(),reference=category.detectionReference;delete category.detectionReference;c.renderAll();
  await $(selector).click();assert.equal(calls.setup,1);assert.equal(calls.detection,undefined);assert.equal(c.history.length,0);
  category.detectionReference=reference;c.renderAll();await $(selector).click();
  assert.equal(calls.setup,1);assert.equal(calls.detection.length,1);assert.equal(calls.detection[0].category,category);
  assert.deepEqual(Array.from(calls.detection[0].targets,image=>image.id),['one']);
});

for(const reason of ['import','busy','no-photo'])test(`unregistered setup remains unavailable during ${reason}`,()=>{
  const {c,$,category}=fixture();delete category.detectionReference;
  if(reason==='import')c.addFiles.pending=1;
  if(reason==='busy')c.quickState.run={category,targets:c.P.images,rows:[],index:0,added:0};
  if(reason==='no-photo'){c.P.images=[];c.activeImageId=null;}
  c.renderAll();blocked($,['#workspaceDetect','#quickCurrent','#quickAll','#quickFiltered']);
  assert.equal($('#autoOpen').disabled,true);assert.equal($('#autoThreshold').disabled,reason!=='no-photo');
});

test('all-photo and filtered detection never turn missing references into a partial run',async()=>{
  const {c,category,calls}=fixture();delete category.detectionReference;
  await c.startQuickDetection(true);await c.startQuickDetection('filtered');
  assert.equal(calls.detection,undefined);assert.equal(calls.setup,undefined);assert.equal(c.history.length,0);
});

test('detection uses the built-in CPU model automatically while honoring the visible sensitivity choice',async()=>{
  const {c,$,calls}=fixture();$('#autoBackend').value='webgpu';$('#autoPrecision').value='fp16';$('#autoThreshold').value='0.25';
  await c.startQuickDetection(false);const run=calls.detection[0];
  assert.equal(run.model,c.autoBuiltinModel);assert.equal(run.backend,'wasm');assert.equal(run.precision,'fp32');assert.equal(run.threshold,.25);
});

test('empty filtered results explain only the list restriction while current and all remain ready',()=>{
  const {c,$}=fixture();c.matchingPhotos=()=>[];c.quickSync();
  blocked($,['#quickFiltered']);
  for(const selector of ['#workspaceDetect','#quickCurrent','#quickAll'])assert.equal($(selector).disabled,false,selector);
  assert.equal($('#workspaceDetectionHint').hidden,true);
});

test('running detection explains unavailable actions consistently in photo view and inspector',async()=>{
  const {c,$}=fixture();c.quickProcessImages=async()=>{};await c.startQuickDetection(false);
  blocked($,['#workspaceDetect','#quickCurrent','#quickAll','#quickFiltered']);visibleReason($);
  assert.notEqual($('#workspaceDetectionHint').textContent,c.t('quickNeedReferenceShort',{type:c.activeCategory().name}));
  assert.equal($('#workspace').inert,true);
});

test('no photos disables all detection actions with a visible reason',()=>{
  const {c,$}=fixture();c.P.images=[];c.activeImageId=null;c.quickSync();
  blocked($,['#workspaceDetect','#quickCurrent','#quickAll','#quickFiltered']);visibleReason($);
});


test('starting from the photo keeps the first examples in place and never counts a draft',async()=>{
  const {c,$,category,calls}=fixture();delete category.detectionReference;c.renderAll();
  const initial=JSON.stringify(c.P);await $('#workspaceDetect').click();
  assert.equal(calls.setup,undefined);assert.equal($('#photoExampleTools').hidden,false);
  assert.equal($('#workspaceDetect').disabled,true);
  assert.equal($('#photoExampleLayer').hidden,false);
  assert.equal($('#workspaceDetect').textContent,c.t('autoRun'));
  $('#photoExampleCancel').onclick();
  assert.equal($('#photoExampleLayer').hidden,true);assert.equal($('#workspaceDetect').disabled,false);
  assert.equal($('#workspaceDetect').textContent,c.t('photoSetupCount'));
  assert.equal(JSON.stringify(c.P),initial);assert.equal(c.history.length,0);
});

test('saved examples run from the photo in one click, and repeated runs report duplicates and zero additions',async()=>{
  const {c,$,images}=fixture();c.mode='pan';c.lang='ja';
  // Run the actual batch commit and UI, replacing the inference boundary only.
  vm.runInContext(context.workflow,c);
  c.quickInferImage=async()=>({candidates:[{x:.1,y:.2,w:.2,h:.2}]});await $('#workspaceDetect').click();
  assert.equal(c.mode,'pan');assert.equal(images[0].markers.length,1);
  assert.equal($('#photoDetectionSummary').textContent,'1個追加・合計1個');
  assert.equal($('#photoDetectionUndo').hidden,false);assert.equal(c.quickState.report.opener,'#workspaceDetect');
  await $('#workspaceDetect').click();assert.equal(images[0].markers.length,1);
  assert.match($('#photoDetectionSummary').textContent,/0個追加・合計1個.*重複.*1/);
  assert.equal($('#photoRetryExample').hidden,true);
  $('#photoDetectionUndo').onclick();assert.equal(images[0].markers.length,1);
  assert.equal($('#photoDetectionResult').hidden,true);
});

test('an empty run offers example editing beside the result',async()=>{
  const {c,$}=fixture();vm.runInContext(context.workflow,c);
  c.quickInferImage=async()=>({candidates:[]});
  await $('#workspaceDetect').click();
  assert.equal($('#photoDetectionSummary').textContent,c.t('photoResult',{added:0,total:0}));
  assert.equal($('#photoRetryExample').hidden,false);
});

test('a detection-specific undo cannot overwrite later history or changes made without creating history',async()=>{
  for(const withHistory of [true,false]){
    const {c,$,images}=fixture();vm.runInContext(context.workflow,c);
    c.quickInferImage=async()=>({candidates:[{x:.1,y:.2,w:.2,h:.2}]});await $('#workspaceDetect').click();
    const stale=$('#photoDetectionUndo').onclick;
    if(withHistory)c.pushHistory();
    images[0].note='Later edit';c.touch();
    assert.equal($('#photoDetectionResult').hidden,true);stale();
    assert.equal(images[0].note,'Later edit');assert.equal(images[0].markers.length,1);
  }
});

test('a failed or stopped photo run shows its reason next to the photo without an undo action',async()=>{
  for(const outcome of ['autoInvalidImage','autoModelError','cancelled']){
    const {c,$,images}=fixture();vm.runInContext(context.workflow,c);
    c.quickInferImage=async run=>{if(outcome==='cancelled'){c.finishQuickDetection(run,'cancelled');return}throw Error(outcome)};
    await $('#workspaceDetect').click();
    assert.equal($('#photoDetectionResult').hidden,false);
    assert.ok($('#photoDetectionSummary').textContent.includes(c.t(outcome==='cancelled'?'quickState_cancelled':outcome)));
    assert.equal($('#photoDetectionUndo').hidden,true);assert.equal(images[0].markers.length,0);
  }
});


test('photo examples use the current rotated display geometry and abandon interrupted or stale gestures',async()=>{
  const {c,$,category}=fixture();delete category.detectionReference;c.renderAll();
  const frame={ox:10,oy:20,dw:200,dh:100,rot:90};
  c.layout=()=>({...frame});c.screenPoint=e=>({x:e.clientX,y:e.clientY});
  vm.runInContext(context.geometry,c);
  let advanced;c.openAutoDetection=boxes=>{advanced=boxes};
  const layer=$('#photoExampleLayer');layer.setPointerCapture=()=>{};
  function send(type,id,x,y){
    layer[type]({pointerId:id,isPrimary:id===1,clientX:x,clientY:y,button:0,stopPropagation(){},preventDefault(){}});
  }
  await $('#workspaceDetect').click();
  send('pointerdown',1,50,40);send('pointermove',1,110,80);send('pointerdown',2,80,70);
  send('pointerup',2,80,70);send('pointerup',1,110,80);
  send('pointerdown',1,50,40);send('pointercancel',1,110,80);send('pointerup',1,110,80);
  send('pointerdown',1,50,40);frame.ox=24;send('pointerup',1,110,80);
  assert.equal($('#workspaceDetect').disabled,true);
  frame.ox=10;send('pointerdown',1,50,40);send('pointerup',1,110,80);
  send('pointerdown',1,130,30);send('pointerup',1,170,60);
  assert.equal($('#workspaceDetect').disabled,false);
  $('#photoExampleEdit').onclick();
  const rounded=Array.from(advanced,b=>[b.x,b.y,b.w,b.h].map(n=>Math.round(n*100)));
  assert.deepEqual(rounded,[[20,50,40,30],[10,20,30,20]]);
  assert.equal($('#photoExampleLayer').hidden,true);assert.equal(c.history.length,0);
});


test('unsupported detection leaves the reason on the photo and preserves all markers and history',async()=>{
  const {c,$,images}=fixture();c.Worker=undefined;
  await $('#workspaceDetect').click();
  assert.equal($('#photoDetectionResult').hidden,false);
  assert.ok($('#photoDetectionSummary').textContent.includes(c.t('autoUnsupported')));
  assert.equal($('#photoDetectionUndo').hidden,true);assert.equal(images[0].markers.length,0);assert.equal(c.history.length,0);
});

test('the current photo and type keep live review through manual edits and history, not the old detection receipt',async()=>{
  const {c,$,images}=fixture();vm.runInContext(context.workflow,c);
  c.quickInferImage=async()=>({candidates:[{x:.1,y:.2,w:.2,h:.2}]});
  await $('#workspaceDetect').click();
  const staleUndo=$('#photoDetectionUndo').onclick;
  assert.equal($('#photoReviewStrip').hidden,false);
  assert.equal($('#reviewMore').getAttribute('aria-expanded'),'false');
  c.pushHistory();images[0].markers.push({id:'manual',categoryId:'a',shape:'point',x:.8,y:.8});
  c.touch();c.renderAll();staleUndo();
  for(const [action,total] of [[()=>{},2],[c.undo,1],[c.redo,2]]){
    action();assert.equal(images[0].markers.length,total);
    assert.equal($('#photoReviewStrip').hidden,false);
    assert.equal($('#comparePhoto').disabled,false);
    assert.equal($('#photoDetectionUndo').hidden,true);
    assert.equal($('#reviewCount').textContent,c.t('reviewNow',{total}));
  }
  c.activeImageId=images[1].id;c.renderAll();assert.equal($('#photoReviewStrip').hidden,true);
  c.activeImageId=images[0].id;c.activeCategoryId='other';c.renderAll();assert.equal($('#photoReviewStrip').hidden,true);
  c.activeCategoryId='a';c.renderAll();assert.equal($('#photoReviewStrip').hidden,false);
  c.undo();c.undo();assert.equal($('#photoReviewStrip').hidden,true);
});
