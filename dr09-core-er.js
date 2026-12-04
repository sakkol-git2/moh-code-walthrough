// Simulated row states, derived from pinned methods; all values and IDs are teaching fixtures.
function dr09Result(operation){
 const snapshot={registration_id:2402,profile_id:209,prerequisite_profile_id:42,application_type:'IMPORT',product_name:'Product B',pack_size:'Box 10',mah_name:'Holder B',mah_address:'Holder address B',manufacturer_name:'Manufacturer B',manufacturer_address:'Factory address B'};
 const licence={id:2502,profile_id:209,status:'ACTIVE',expiry_date:'2026-12-01T00:00:00Z',renewed_count:0};
 if(operation.type==='UPDATE')Object.assign(snapshot,operation.change);
 if(operation.type==='RENEW')Object.assign(licence,{expiry_date:'2029-12-01T00:00:00Z',renewed_count:1,issue_date:'2026-11-18T08:00:00Z'});
 if(operation.type==='TERMINATE')licence.status='TERMINATED';
 return {snapshot,licence};
}
function dr09Rows(service,frame){
 if(service.code==='DR09')return dr09RegistrationRows(frame);
 const op=currentDr09Operations[service.code];
 const steps = currentDr09Steps(service,op);
 const special = frame.id.startsWith('stale') ? 'stale' : frame.id.startsWith('rollback') ? 'rollback' : frame.id.startsWith('duplicate') ? 'duplicate' : '';
 const effectiveId = special === 'stale' ? 'recheck' : special === 'duplicate' ? 'commit' : special === 'rollback' ? (frame.id === 'rollbackBefore' ? 'mutate' : frame.id === 'rollbackFailure' ? 'flush' : 'dispatch') : frame.id;
 const position = steps.findIndex(step => step.id === effectiveId);
 const reached = id => position >= steps.findIndex(step => step.id === id);
 const split = reached('split'), copied = reached('copy'), reviewed = reached('review'), committed = reached('commit');
 const result=dr09Result(op),initial=dr09Result({...op,type:'INITIAL'});
 const sourceProduct=Object.fromEntries(Object.entries(initial.snapshot).filter(([key])=>!['registration_id','profile_id'].includes(key)));
 const product={license_id:2502,source_expiry_date:'2026-12-01T00:00:00Z',source_product:structuredClone(sourceProduct),...(op.option?{changes:[{service_code:op.option,values:op.change}]}:op.type==='TERMINATE'?{cancellation_reason:'Applicant requests withdrawal'}:{changed_documents:['product_photo']})};
 const approvedPayload={contract_version:1,profile_id:209,products:[product],_user_id:'sample-owner',_application_no:'DEMO-2900-01',_approved_date:'2026-11-18T08:00:00Z'};
 const mutated=reached('mutate');
 const parentStatus = reviewed ? 'COMPLETED' : split ? 'SUBMITTED' : reached('payment') && op.type !== 'TERMINATE' ? 'AWAITING_PAYMENT' : 'DRAFT';
 const rows={
 parent:{data:reached('persist')?{id:2900,parent_application_id:null,profile_id:209,status:parentStatus,license_ids:[2502,2503]}:null,state:!reached('persist')?'Absent':effectiveId==='persist'?'Pending draft write':split&&!reached('childReview')?'Pending split':'Committed'},
 app:{data:split?{id:2901,parent_application_id:2900,profile_id:209,status:reviewed?'APPROVED':'SUBMITTED',license_ids:copied?[2502]:[],application_no:'DEMO-2900-01'}:null,state:!split?'Absent':!reached('childReview')?'Pending split':'Committed'},
 sibling:{data:split?{id:2902,parent_application_id:2900,profile_id:209,status:reviewed?'REJECTED':'SUBMITTED',license_ids:copied?[2503]:[],application_no:'DEMO-2900-02'}:null,state:!split?'Absent':!reached('childReview')?'Pending split':'Committed'},
 section:{data:!reached('persist')?null:{id:copied?2921:2912,application_id:copied?2901:2900,profile_id:209,type:'DR09_PRODUCT',data:structuredClone(product)},state:!reached('persist')?'Absent':effectiveId==='persist'?'Pending draft write':copied&&!reached('childReview')?'Pending child copy':'Committed frozen source'},
 profile:{data:{id:209,status:'ACTIVE',user_id:'sample-owner'},state:reached('receipt')&&!committed?'Pending audit update':'Previously committed'},
 registration:{data:{registration_id:2402,profile_id:209,license_id:2502,service_code:'GDHT-HS-L'},state:reached('receipt')&&!committed?'Pending synchronization':'Previously committed'},
 licence:{data:mutated?result.licence:initial.licence,state:mutated?(committed?'Committed result':'Pending operation'):'Previously committed'},
 snapshot:{data:mutated?result.snapshot:initial.snapshot,state:mutated?(committed?'Committed result':'Pending operation'):'Previously committed'},
 receipt:{data:reached('receipt')?{application_id:2901,service_code:op.runtime,approved_payload:approvedPayload}:null,state:!reached('receipt')?'Absent':committed?'Committed':'Pending insert / flush'},
 other:{data:{id:2501,profile_id:209,status:'ACTIVE'},state:'Committed and unchanged'}
 };
 if(special==='stale'){rows.snapshot.data.pack_size='Box 12 from another operation';rows.snapshot.state='Other operation already committed';rows.parent.state='Earlier draft remains committed';}
 if(special==='rollback'&&frame.id==='rollbackAfter'){rows.receipt={data:null,state:'Absent after rollback'};rows.app.state='Earlier approval remains committed';}

 return rows;
}
function dr09ErNodes(){return [
 {id:'parent',name:'applications · main',label:'Main batch',key:'id 2900 · aggregate status',x:20,y:80,refs:['d9Split'],fields:['id','status','license_ids']},
 {id:'sibling',name:'applications · child C',label:'Sibling C review',key:'id 2902 · parent 2900',x:300,y:300,refs:['d9Split'],fields:['parent_application_id','status']},
 {id:'app',name:'applications · child B',label:'Child B review',key:'id 2901 · parent 2900',x:20,y:300,refs:['d9Split'],fields:['application_id','status']},
 {id:'section',name:'application_sections',label:'B’s draft section',key:'parent 2912 → child copy 2921',x:20,y:540,refs:['d9Section','d9SectionSchema','d9SectionFk','d9Draft'],fields:['license_id','source_product','source_expiry_date','changes','attachments']},
 {id:'profile',name:'profiles',label:'Existing selected profile',key:'id 209',x:850,y:80,refs:['d9Approval'],fields:['profile_id']},
 {id:'registration',name:'regulatory_registrations',label:'B’s registration',key:'registration_id 2402',x:850,y:300,refs:['studyRegistrationsSchema','studyRegistrationFks','d9Approval'],fields:['registration_id','license_id']},
 {id:'licence',name:'licenses',label:'B’s existing licence',key:'id 2502 · profile_id 209',x:850,y:540,refs:['studyLicensesSchema','studyLicenseProfileFk','d9Approval'],fields:['license_id','source_expiry_date','expiry_date','renewed_count']},
 {id:'snapshot',name:'health_supporting_product_license_details',label:'B’s approved product facts',key:'registration_id 2402',x:1230,y:300,refs:['d9SnapshotEntity','d9SnapshotSchema','d9UpdateHandler'],fields:['product_name','pack_size','application_type','mah_name','mah_address','manufacturer_name','manufacturer_address']},
 {id:'receipt',name:'health_supporting_operation_receipts',label:'Operation replay receipt',key:'application_id 2901 · PK',x:1230,y:80,refs:['d9Receipt','d9ReceiptSchema','d9Approval'],fields:['application_id','contract_version']},
 {id:'other',name:'licenses · unselected A',label:'A stays unchanged',key:'id 2501 · not selected',x:1230,y:540,refs:['d9Approval'],fields:[]}
 ];}
const dr09OperationEdges=[
 {from:'app',to:'parent',ratio:'N:1',key:'child.parent_application_id → main.id',note:'Children and main are application rows. One child belongs to one main; a main contains one child per selected product.',path:'M130 300 V190',x:130,y:245,refs:['d9Split']},
 {from:'sibling',to:'parent',ratio:'N:1',key:'sibling.parent_application_id → main.id',note:'C has its own review. Its rejected decision leaves B free to be approved.',path:'M410 300 V135 H240',x:410,y:245,refs:['d9Split']},
 {from:'section',to:'app',ratio:'N:1',key:'application_sections.application_id → applications.id',note:'The parent keeps its sections. A copied child section points to its own child application. This diagram selects the B copy after the copy checkpoint.',path:'M130 540 V410',x:130,y:475,refs:['d9Section','d9Draft']},
 {from:'registration',to:'profile',ratio:'N:1',key:'regulatory_registrations.profile_id → profiles.id',note:'Many registrations belong to a profile.',path:'M960 300 V190',x:960,y:245,refs:['studyRegistrationsSchema','studyRegistrationFks']},
 {from:'registration',to:'licence',ratio:'1:1',key:'regulatory_registrations.license_id → licenses.id',note:'Required unique licence reference.',path:'M960 410 V540',x:960,y:475,refs:['studyRegistrationsSchema','studyRegistrationFks']},
 {from:'licence',to:'profile',ratio:'N:1',key:'licenses.profile_id → profiles.id',note:'One profile owns many licences.',path:'M850 595 H790 V135 H850',x:790,y:475,refs:['studyLicensesSchema','studyLicenseProfileFk']},
 {from:'snapshot',to:'registration',ratio:'1:1',key:'detail.registration_id → regulatory_registrations.registration_id',note:'The detail uses the registration ID as its PK/FK.',path:'M1230 355 H1070',x:1150,y:355,refs:['d9SnapshotSchema','d9SnapshotEntity']},
 {from:'snapshot',to:'profile',ratio:'N:1',key:'detail.profile_id → profiles.id',note:'Separate profile reference on the product detail.',path:'M1340 300 V40 H960 V80',x:1150,y:40,refs:['d9SnapshotSchema']}
];
const dr09ErEdges = dr09OperationEdges;
