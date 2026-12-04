// Registration uses the same checkpoint renderer, with its own persistence model.
currentDr09Operations.DR09={type:'REGISTER',runtime:'GDHT-HS-L',effect:'Register new products through independent child reviews.',documents:'Each product owns its required evidence and LOCAL / IMPORT type. Only establishment_decision is shared. Inspect the current registration validator for required keys.',gap:'This lesson follows the pinned refactor. Source inspection and simulated row transitions do not execute backend services.'};
function dr09RegistrationFrames(){
 const checkpoints=[
 ['request',0,'Describe new products','HealthSupportingRegistrationRequestDto','Supply health_supporting_product.products with each product’s own application_type, name, facts and attachments. Choose the establishment profile and licence. Main requests accept up to 10 products; a child accepts one.','d9Register'],
 ['persist',0,'Save the main draft and product rows','saveApplication → saveDetail / saveProducts','The registration strategy delegates common saving to the register handler. Its feature callback writes the detail header and product rows under the main application. These are new product proposals.','d9Register'],
 ['draftCommit',0,'Read back the saved draft','mapToResponseDto','The response loads the detail and products by application ID. A successful transaction commits the draft. Profile has not yet issued the proposed product licences.','d9Register'],
 ['evidence',1,'Validate each product','buildValidationProcessor','Submit checks the stored prerequisite selection, product count, required fields and each product’s evidence. Another product’s documents cannot satisfy missing evidence. Inspect the validator before proceeding.','d9Register'],
 ['payment',1,'Pay for the main batch','getApplicationRequestServices → submitApplication','The registration strategy supplies product-count quantity. In the payment-required branch the main waits for payment; payment continuation reaches submission finalization.','d9Submit'],
 ['split',1,'Create child application rows','finalizeSubmission → SubApplicationServiceImpl.split','The strategy opts into splitsPerProduct. Core creates one child per saved product, copies shared context and payment state, and links children to main 2900.','d9Split'],
 ['copy',1,'Copy each product and its detail header','copyProductToSubApplication','Registration writes a separate detail header for each child, including prerequisite profile, licence and snapshot. It copies the indexed product’s fields and attachments into a child product row. The main keeps its original rows.','d9Register'],
 ['childReview',1,'Start independent child reviews','sendNotifications(CREATE / SUBMIT)','Core opens and submits each child review after copying its product. Product B and C can receive different decisions. Their inherited payment state avoids a second payment for the same batch.','d9Split'],
 ['review',2,'Approve B and reject C','refreshParentStatus → rollUp','This fixture approves child 2901 and rejects 2902. The parent becomes COMPLETED once all children are decided. All rejected would yield REJECTED. Parent rollup does not issue a product licence.','d9Split'],
 ['kafka',2,'Build B’s registration approval','buildApprovedFormData','The approved child supplies its own detail and one product to health_supporting_product. The envelope identifies child 2901. C’s rejected product does not enter B’s approval.','d9Register'],
 ['dispatch',2,'Dispatch registration in Profile','processApprovedMessage → mapper → registerHandler.handle','GDHT-HS-L resolves to HealthSupportingLicenseRegistrationStrategy. It maps the approved message to the registration request and delegates to the feature handler.','d9RegisterEntry'],
 ['replay',2,'Check registration source identity','existsBySourceApplicationId','If this child already produced DR09 licence details, the feature handler returns. Registration uses source application identity and the source application/position unique index for repeat-delivery protection.','d9RegisterHandler'],
 ['mutate',2,'Create the registration, licence and detail','BaseRegisterHandler → processLicenses','The supported registration hook builds a registration and licence for the product. It copies the approved facts into the product detail, linking the detail to the profile and registration and recording source application 2901 and position 0.','d9RegisterHandler'],
 ['commit',2,'Complete registration and request its certificate','Registration handler transaction / certificate publisher','Successful completion commits the registration result. Certificate generation follows its publication flow. Application approval and Profile processing have separate transaction boundaries. A PDF is a later result to verify.','d9RegisterHandler']
 ];
 return checkpoints.map(([id,stage,title,method,text,ref])=>({id,stage,title,method,text,refs:[ref,'d9Register','d9RegisterHandler'],access:id==='copy'?['app','header','section']:stage===2?['app','registration','licence','snapshot']:['parent','app','section'],failure:'An escaping failure rolls back pending writes in the owning transaction. Earlier committed Application decisions survive a later Profile failure.',data:{application_id:stage===2?2901:2900,service_code:'GDHT-HS-L',health_supporting_product:{prerequisite_profile_id:42,prerequisite_license_id:43,products:[{product_name:'Product B',application_type:'IMPORT'},...(stage===2?[]:[{product_name:'Product C',application_type:'LOCAL'}])]}}}));
}
function dr09RegistrationRows(frame){
 const frames=dr09RegistrationFrames(),index=frames.findIndex(f=>f.id===frame.id),at=id=>index>=frames.findIndex(f=>f.id===id);
 const row=(data,state=(frame.id==='persist'?'Pending draft write':['split','copy'].includes(frame.id)?'Pending split':'Committed'))=>({data,state}),absent=()=>row(null,'Absent');
 const split=at('split'),copy=at('copy'),approved=at('review'),created=at('mutate'),state=at('commit')?'Committed result':'Pending registration';
 return {
 parent:at('persist')?row({id:2900,status:approved?'COMPLETED':split?'SUBMITTED':at('payment')?'AWAITING_PAYMENT':'DRAFT'},frame.id==='persist'?'Pending draft write':'Committed'):absent(),
 app:split?row({id:2901,parent_application_id:2900,status:approved?'APPROVED':'SUBMITTED'}):absent(),
 sibling:split?row({id:2902,parent_application_id:2900,status:approved?'REJECTED':'SUBMITTED'}):absent(),
 header:at('persist')?row({application_id:copy?2901:2900,prerequisite_profile_id:42,prerequisite_license_id:43}):absent(),
 section:at('persist')?row({id:copy?2921:2912,application_id:copy?2901:2900,product_name:'Product B',application_type:'IMPORT',attachments:[{key:'application_form',id:'B-form'}]}):absent(),
 profile:row({id:209,status:'ACTIVE'},'Selected profile fixture'),
 registration:created?row({registration_id:2402,profile_id:209,license_id:2502,service_code:'GDHT-HS-L'},state):absent(),
 licence:created?row({id:2502,profile_id:209,status:'ACTIVE'},state):absent(),
 snapshot:created?row({registration_id:2402,profile_id:209,product_name:'Product B',application_type:'IMPORT',source_application_id:2901,source_position:0},state):absent(),
 other:row({id:2501,status:'ACTIVE'},'Existing unrelated licence')
 };
}
function dr09RegistrationNodes(){
 return dr09ErNodes().filter(n=>n.id!=='receipt').map(n=>({...n,refs:['d9RegisterHandler','d9Register'],...(n.id==='snapshot'?{label:'B’s issued product detail',fields:['source_application_id','source_position','registration_id','application_type']}:{}),...(n.id==='licence'?{label:'B’s new licence'}:{})})).map(n=>n.id==='section'?{...n,name:'application_health_supporting_product_details',label:'B’s product row',refs:['d9RegistrationProduct','d9Register'],fields:['application_id','product_name','application_type','attachments']}:n).concat([{id:'header',name:'application_health_supporting_details',label:'Child detail header',key:'application_id · PK / FK',x:300,y:540,refs:['d9RegistrationDetail','d9Register'],fields:['application_id','prerequisite_profile_id','prerequisite_license_id']}]);
}
function dr09RegistrationEdges(){
 return dr09OperationEdges.map(e=>e.from==='section'?{...e,key:'product.application_id → applications.id',note:'Product rows belong to their own application. The child copy has its own row identity.',refs:['d9RegistrationProduct','d9Register']}:e).concat([{from:'header',to:'app',ratio:'1:1',key:'detail.application_id → applications.id',note:'The header uses application_id as its primary key and application reference.',path:'M410 540 V470 H240 V355',x:410,y:470,refs:['d9RegistrationDetail']}]);
}
