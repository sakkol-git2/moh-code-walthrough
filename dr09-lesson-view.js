// Each range points into an immutable excerpt in dr09-current-evidence.js.
function dr09Checkpoint(service, frame) {
 const operation = currentDr09Operations[service.code];
 if (!operation) return null;
 const registration = service.code === 'DR09';
 const renew = operation.type === 'RENEW', cancel = operation.type === 'TERMINATE';
 const handler = operation.handler, app = operation.app;
 // A diagram reads left to right: source entity, action, resulting entity or state.
 const step = (source, action, result, ref, start, end) => ({source, action, result, ref, start, end});
 const shared = {
  gates: step('Saved application','validate submission','Operation gate','d9Submit',397,410),
  payment: cancel ? step('Cancellation','return empty billing lines','No invoice items',app,128,131) : step('Main application','issue invoice','Awaiting payment','d9Submit',413,425),
  settled: step('Submission','check whether to split','Main or child path','d9Finalize',477,491),
  split: step('Main application','one child per product','Child applications','d9Split',54,69),
  childReview: step('Child application','send CREATE then SUBMIT','Child review','d9Split',65,74),
  returned: step('Returned child','share common documents','Parent and open siblings','d9Split',161,181),
  review: step('Child decisions','roll up statuses','Parent status','d9Split',145,156),
 };
 const register = {
  request: step('Registration request','read supplied products','Draft input','d9Register',99,110),
  placement: step('Request product list','check size before saving','Main ≤ 10 · child ≤ 1','d9Register',112,120),
  prerequisite: step('Selected licence','read establishment','Profile snapshot','d9Register',281,289),
  persist: step('Registration strategy','delegate save','Main application','d9Register',119,137),
  saveHeader: step('Main application','save detail','Registration header','d9Register',291,308),
  saveProducts: step('Request products','resolve files and save','Product rows','d9Register',311,323),
  draftCommit: step('Stored header and products','map draft','Application response','d9Register',167,176),
  evidence: step('Saved product rows','validate each product','Submit field errors','d9Register',335,347),
  billing: step('Saved product rows','count by application ID','Invoice quantity','d9Register',158,164),
  copy: step('Main detail','copy prerequisite snapshot','Child detail','d9Register',231,249),
  copyProduct: step('Indexed main product','copy facts and files','Child product row','d9Register',252,272),
  kafka: step('Approved child','build form data','Approval payload','d9Register',186,199),
  dispatch: step('Approved message','map request','Registration handler','d9RegisterEntry',37,45),
  replay: step('Source application ID','look up issued detail','Skip or process','d9RegisterHandler',49,56),
  context: step('Registration request','initialize context','Resolved profile','d9BaseRegister',71,91),
  productOrigin: step('Selected product','set current product','Licence builder input','d9RegisterHandler',68,81),
  mutate: step('Selected product','build and save','Registration and licence','d9RegisterHandler',78,86),
  saveSnapshot: step('Approved product','link source and registration','Licence detail','d9RegisterHandler',88,96),
  flush: step('Profile graph','save and flush','Pending database writes','d9BaseRegister',95,101),
  sync: step('Changed registrations','synchronize','Registration state','d9BaseRegister',96,103),
  publish: step('Changed licences','publish ISSUE','Certificate request','d9RegisterHandler',118,126),
  commit: step('Registration handler','return from transaction','Registration result','d9BaseRegister',95,103)
 };
 const operationSteps = {
  request: step('Request products','check supplied list size','Draft input','d9Draft',105,114),
  preserve: step('Previous section','match licence ID','Retained product fields','d9Draft',619,641),
  source: step('Selected licence','fetch and validate','Current Profile source','d9Source',67,76),
  freeze: step('Profile source','copy snapshot','Draft section','d9Draft',217,227),
  persist: step('Selected sections','attach to draft','Main application','d9Draft',242,260),
  draftCommit: step('Stored sections','map products','Draft response','d9Draft',490,503),
  recheck: step('Frozen section','compare detail and expiry','Current licence','d9Draft',447,454),
  evidence: step('Stored products','validate selected operation','Submit field errors',app,...(renew?[249,266]:cancel?[91,112]:[248,269])),
  billing: step('Selected products',cancel?'return empty list':renew?'count licences':'count variations',cancel?'No invoice lines':'Invoice quantities',app,...(renew?[132,135]:cancel?[128,131]:[139,151])),
  copy: step('Indexed main section','copy selected product','Child section','d9Draft',374,396),
  kafka: step('Child sections','build approved form','Approval payload','d9Draft',516,535),
  dispatch: step('Approved message','invoke strategy adapter','Profile handler',renew?'d9RenewEntry':cancel?'d9CancelEntry':'d9UpdateEntry',renew?23:24,renew?26:27),
  replay: step('Application ID','lock and compare receipt','Skip or continue','d9Approval',129,138),
  targets: step('Owned profile','resolve selected products','Approval targets','d9Approval',134,142),
  eligible: step('Approval targets','validate batch','Eligible licences',handler,...(renew?[67,86]:cancel?[53,66]:[102,120])),
  mutate: step('Selected licence',renew?'extend validity':cancel?'terminate':'apply selected changes',renew?'Renewed licence':cancel?'Terminated licence':'Updated detail',handler,...(renew?[41,54]:cancel?[39,50]:[144,155])),
  receipt: step('Child approval','persist and flush receipt','Replay identity','d9Approval',291,299),
  flush: step('Changed licences','publish operation','Certificate request','d9Approval',160,167),
  commit: step('Profile handler','complete transaction','Changes and receipt',handler,...(renew?[36,42]:cancel?[30,39]:[62,75]))
 };
 const failure = {
  staleBefore:step('Saved section','holds earlier snapshot','Profile now differs','d9Draft',447,453),
  staleFailure:step('Changed detail or expiry','reject submission','Validation error','d9Draft',447,454),
  staleAfter:step('Rejected submit','leaves saved draft','Original section','d9Draft',449,454),
  rollbackBefore:operationSteps.mutate,
  rollbackFailure:{...operationSteps.commit,source:'Injected exception',action:'rollback',result:'Pending writes discarded'},
  rollbackAfter:{...operationSteps.commit,source:'Rolled-back transaction',action:'restores previous state',result:'No new receipt'},
  duplicateBefore:step('Repeated child approval','lookup by application ID','Existing receipt','d9Approval',232,241), duplicateCheck:step('Existing receipt','compare code and payload','Skip identical approval','d9Approval',232,241),
  duplicateAfter:step('Identical approval','early return','Existing result','d9Approval',129,133)
 };
 return (registration ? register : failure)[frame.id] || (!registration && operationSteps[frame.id]) || shared[frame.id];
}

// Only show relationships involved in this step. Pending objects and cross-service
// snapshots have different lifetimes from the rows on either side of a local FK.
function dr09RelationDiagram(service, frame) {
 const registration=service.code==='DR09';
 const draft=registration?'Product row':'Product section';
 const owner=frame.stage===0||['evidence','billing','recheck'].includes(frame.id)?'Main application':'Child application';
 const membership=[owner,'1 → many',draft];
 const children=['Main application','1 → many','Child applications'];
 const issued=['Registration','1 → 1','Licence'];
 const detail=['Registration','1 → 1','Product detail'];
 const source=['Draft section','snapshot of','Profile licence and detail'];
 const relationship={
  saveHeader:['Main application','1 → 1','Detail header'],saveProducts:membership,
  persist:registration?null:membership,draftCommit:membership,evidence:membership,billing:membership,
  preserve:membership,freeze:source,recheck:source,split:children,childReview:children,returned:children,review:children,
  copy:registration?['Child application','1 → 1','Detail header']:membership,copyProduct:membership,kafka:membership,
  targets:issued,mutate:issued,saveSnapshot:detail,sync:issued,staleBefore:source,staleFailure:source,staleAfter:source
 }[frame.id];
 if(!relationship)return '';
 const [left,edge,right]=relationship;
 return '<div class="dr09-relation" aria-label="Entity relationship"><span>'+left+'</span><small>'+edge+'</small><span>'+right+'</span></div>';
}

function dr09LessonRoute(code,index,scenario) {
 return '#subservices/'+code+'/'+index+(scenario==='success'?'':'/'+scenario);
}
function conciseSubservices(code='DR09.03',index=0,scenario='success') {
 const services=drServiceCatalog.filter(s=>s.family==='DR09');
 const service=services.find(s=>s.code===code)||services.find(s=>s.code==='DR09.03');
 const supported=!!currentDr09Operations[service.code];
 if (!supported||service.code==='DR09') scenario='success';
 const frames=dr09LessonFrames(service,scenario);
 index=Math.min(Math.max(index,0),frames.length-1);
 const frame=frames[index], route=i=>dr09LessonRoute(service.code,i,scenario);
 const option=(value,label,selected)=>'<option value="'+value+'"'+(selected?' selected':'')+'>'+escapeHtml(label)+'</option>';
 const stageLinks=subserviceStageNames.map((label,stage)=>{
  const first=frames.findIndex(f=>f.stage===stage);
  return first<0?'':'<a href="'+route(first)+'"'+(stage===frame.stage?' aria-current="step"':'')+'>'+label+'</a>';
 }).join('');
 const step=dr09Checkpoint(service,frame);
 let panels='<section class="panel"><h2>Free Sale Certificate</h2><p>The pinned implementation has no DR09.02 handler to trace.</p></section>';
 if(step){
  const e=evidence[step.ref],lines=e.code.split('\n');
  const snippet=lines.slice(step.start-1,step.end).join('\n').trimEnd();
  const from=e.line+step.start-1, to=from+snippet.split('\n').length-1;
  const url='https://github.com/Techo-Startup-Center/'+e.repo+'/blob/'+e.rev+'/'+e.path+'#L'+from+'-L'+to;
  panels='<section class="panel" id="dr09CheckpointDiagram"><small>'+subserviceStageNames[frame.stage]+' · '+(index+1)+' / '+frames.length+'</small><h2>'+escapeHtml(frame.title)+'</h2>'+
   '<div class="dr09-step-diagram"><strong>'+escapeHtml(step.source)+'</strong><span>→ '+escapeHtml(step.action)+' →</span><strong>'+escapeHtml(step.result)+'</strong></div>'+dr09RelationDiagram(service,frame)+'<p>'+escapeHtml(frame.text)+'</p></section>'+
   '<section class="panel" id="conciseImplementation"><h2>Code inspection</h2><a href="'+url+'">'+escapeHtml(e.path.split('/').pop())+' · L'+from+'–'+to+'</a>'+pre(snippet)+'</section>';
 }
 main.innerHTML='<h1>DR09 · Core flow</h1><label class="field">Operation <select id="conciseService">'+services.map(s=>option(s.code,s.code+' · '+s.name,s.code===service.code)).join('')+'</select></label>'+
 (supported&&service.code!=='DR09'?'<label class="field">Scenario <select id="dr09Scenario">'+Object.entries(dr09Scenarios).map(([v,l])=>option(v,l,v===scenario)).join('')+'</select></label>':'')+
 (supported?'<nav class="concise-stages">'+stageLinks+'</nav><label class="field">Checkpoint <select id="conciseCheckpoint">'+frames.map((f,i)=>option(i,(i+1)+' · '+f.title,i===index)).join('')+'</select></label>':'')+panels+
 (supported?'<div class="choices">'+(index?'<a class="btn light" href="'+route(index-1)+'">← Previous</a>':'')+(index+1<frames.length?'<a class="btn" href="'+route(index+1)+'">Next checkpoint →</a>':'')+'</div>':'');
 main.querySelector('#conciseService').onchange=e=>{location.hash=dr09LessonRoute(e.target.value,0,'success');};
 if(supported)main.querySelector('#conciseCheckpoint').onchange=e=>{location.hash=route(Number(e.target.value));};
 const select=main.querySelector('#dr09Scenario');
 if(select)select.onchange=e=>{location.hash=dr09LessonRoute(service.code,0,e.target.value);};
}
