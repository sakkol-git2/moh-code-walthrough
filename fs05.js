const steps = window.fs05Steps;
let current = Math.max(0, Math.min(steps.length - 1, Number(location.hash.slice(1)) || 0));
const byId = id => document.getElementById(id);
function render() {
  const step = steps[current];
  byId('steps').replaceChildren(...steps.map((item, index) => {
    const button = document.createElement('button');
    button.textContent = item.title;
    button.setAttribute('aria-current', String(index === current));
    button.onclick = () => { current = index; render(); };
    return button;
  }));
  for (const key of ['title','why','rows']) byId(key).textContent = step[key];
  byId('question').textContent = step.q;
  byId('answer').textContent = step.a;
  byId('question').parentElement.open = false;
  byId('owner').textContent = 'MOH-' + step.repo;
  byId('position').textContent = `${current + 1} / ${steps.length}`;
  byId('pin').textContent = `Inspected branch ${step.branch} · commit ${step.sha}`;
  byId('path').textContent = step.path;
  byId('code').replaceChildren(...step.source.split('\n').map((text,index) => {
    const line = document.createElement('span');
    line.className = 'line' + (index + 1 === step.line ? ' highlight' : '');
    const number = document.createElement('span'); number.className = 'num'; number.textContent = index + 1;
    line.append(number, document.createTextNode(text)); return line;
  }));
  byId('code').scrollTop = Math.max(0,(step.line - 5) * 21.45);
  byId('prev').disabled = current === 0;
  byId('next').disabled = current === steps.length - 1;
  history.replaceState(null,'','#' + current);
}
byId('prev').onclick = () => { if(current > 0) {current--;render();} };
byId('next').onclick = () => { if(current < steps.length-1) {current++;render();} };
byId('find').onclick = () => {
  const term = byId('search').value.toLowerCase();
  const lines = [...byId('code').children];
  lines.forEach(line => line.classList.toggle('highlight', Boolean(term) && line.textContent.toLowerCase().includes(term)));
  const index = lines.findIndex(line => line.classList.contains('highlight'));
  if(index >= 0) byId('code').scrollTop = Math.max(0,(index - 3)*21.45);
};
function rollUp(states) {
  if(states.every(state => state === 'SUBMITTED')) return 'SUBMITTED';
  if(!states.every(state => ['APPROVED','REJECTED'].includes(state))) return 'IN_PROGRESS';
  return states.every(state => state === 'REJECTED') ? 'REJECTED' : 'COMPLETED';
}
function updateTree() {
  const states = [byId('a').value,byId('b').value];
  byId('parent').textContent = rollUp(states);
  ['a','b'].forEach((key,index) => {byId('s'+key).textContent=states[index];byId('l'+key).textContent=states[index]==='APPROVED'?'Registration → licence → certificate operation':states[index]==='REJECTED'?'Review concluded with rejection':'Awaiting a final decision';});
}
byId('a').onchange=updateTree;byId('b').onchange=updateTree;
render();updateTree();
