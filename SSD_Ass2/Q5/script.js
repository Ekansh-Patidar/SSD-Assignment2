// Elements
const inputEl = document.getElementById('schema-input');
const fileEl = document.getElementById('file');
const generateBtn = document.getElementById('generate');
const clearBtn = document.getElementById('clear');
const dictEl = document.getElementById('dictionary');
const boxesEl = document.getElementById('boxes');
const linksSvg = document.getElementById('links-svg');
const downloadHtmlBtn = document.getElementById('download-html');
const downloadSvgBtn = document.getElementById('download-svg');
const downloadPngBtn = document.getElementById('download-png');
const printPdfBtn = document.getElementById('print-pdf');
const outputEl = document.getElementById('output');
const diagramArea = document.getElementById('diagram-area');

let currentModel = { tables: [], relations: [] };

// ---- File upload
fileEl.addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  inputEl.value = await f.text();
});

// ---- Clear
clearBtn.addEventListener('click', () => {
  inputEl.value = '';
  dictEl.innerHTML = '';
  boxesEl.innerHTML = '';
  linksSvg.innerHTML = '';
  currentModel = { tables: [], relations: [] };
});

// ---- Generate
generateBtn.addEventListener('click', () => {
  const raw = (inputEl.value || '').trim();
  if (!raw) return alert('Paste schema or upload a file first');
  const model = parseSchema(raw);
  if (!model.tables.length) return alert('Parsing failed or no tables found!');
  currentModel = model;
  renderDictionary(model);
  renderDiagram(model);
});

// ---- Export HTML
downloadHtmlBtn.addEventListener('click', async () => {
  // embed CSS from page for consistent look
  const cssText = await fetchCssText();
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Data Dictionary Output</title><style>${cssText}</style></head><body>${outputEl.innerHTML}</body></html>`;
  downloadBlob(html, 'data-dictionary-output.html', 'text/html');
});

// ---- Export SVG
downloadSvgBtn.addEventListener('click', async () => {
  const svgString = await generateCombinedSVG();
  downloadBlob(svgString, 'diagram.svg', 'image/svg+xml;charset=utf-8');
});

// ---- Export PNG
downloadPngBtn.addEventListener('click', async () => {
  const svgString = await generateCombinedSVG();
  const pngUrl = await svgToPng(svgString);
  downloadDataUrl(pngUrl, 'diagram.png');
});

// ---- Export PDF (Diagram as Image)
printPdfBtn.addEventListener('click', async () => {
  const cssText = await fetchCssText();
  const dictHtml = document.getElementById('dictionary-wrap').outerHTML;
  const svgString = await generateCombinedSVG();
  const pngUrl = await svgToPng(svgString);
  const diagramHtml = `<section><h2>2. Table-Table Relation Diagram</h2><img src="${pngUrl}" style="max-width:100%;border:1px solid #ccc;border-radius:6px"/></section>`;
  const full = `<!doctype html><html><head><meta charset="utf-8"><title>Data Dictionary PDF</title><style>${cssText}</style></head><body>${dictHtml}${diagramHtml}</body></html>`;
  const win = window.open('', '_blank');
  win.document.write(full);
  win.document.close();
  win.onload = () => win.print();
});

// ---------------- Parsing ----------------
function parseSchema(text) {
  try { return normalizeFromJSON(JSON.parse(text)); } catch {}
  try {
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    if (xml.getElementsByTagName('table').length) return normalizeFromXML(xml);
  } catch {}
  if (/CREATE\s+TABLE/i.test(text)) return normalizeFromSQL(text);
  return normalizeFromText(text);
}

function normalizeFromJSON(obj) {
  const tables = (obj.tables || []).map(t => ({
    name: t.name,
    description: t.description || '',
    columns: (t.columns || []).map(c => ({
      name: c.name, type: c.type, key: c.key || '',
      description: c.description || '', references: c.references || null
    }))
  }));
  return { tables, relations: extractRelations(tables) };
}

function normalizeFromXML(doc) {
  const tables = [];
  for (let t of doc.getElementsByTagName('table')) {
    const name = t.getAttribute('name');
    const desc = t.getAttribute('description') || '';
    const cols = [];
    for (let c of t.getElementsByTagName('column')) {
      cols.push({
        name: c.getAttribute('name'),
        type: c.getAttribute('type'),
        key: c.getAttribute('key') || '',
        description: c.getAttribute('description') || '',
        references: c.getAttribute('references')
      });
    }
    tables.push({ name, description: desc, columns: cols });
  }
  return { tables, relations: extractRelations(tables) };
}

function normalizeFromSQL(sql) {
  const tables = [];
  const regex = /CREATE\s+TABLE\s+([A-Za-z0-9_]+)\s*\(([\s\S]*?)\);/gi;
  let m;
  while ((m = regex.exec(sql))) {
    const name = m[1];
    const body = m[2];
    const cols = [];
    const rels = [];
    body.split(",").forEach(line => {
      line = line.trim();
      const colMatch = line.match(/^([A-Za-z0-9_]+)\s+([A-Za-z0-9()]+).*$/);
      if (colMatch) {
        cols.push({ name: colMatch[1], type: colMatch[2], key: /PRIMARY/i.test(line) ? "PK" : "", description: "", references: null });
      }
      const fk = line.match(/FOREIGN\s+KEY\s*\((\w+)\)\s+REFERENCES\s+(\w+)\((\w+)\)/i);
      if (fk) {
        rels.push({ from: fk[1], toTable: fk[2], toCol: fk[3] });
      }
    });
    rels.forEach(r => {
      const col = cols.find(c => c.name === r.from);
      if (col) col.references = r.toTable + "." + r.toCol;
    });
    tables.push({ name, description: "", columns: cols });
  }
  return { tables, relations: extractRelations(tables) };
}

function normalizeFromText(txt) {
  const lines = txt.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const tables=[]; let cur=null;
  for(const line of lines){
    const tMatch=line.match(/^Table:\s*([^|]+)(?:\|\s*(.*))?/i);
    if(tMatch){ if(cur) tables.push(cur); cur={name:tMatch[1].trim(),description:(tMatch[2]||'').trim(),columns:[]}; continue;}
    const cMatch=line.match(/^-+\s*([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*:?\s*(.*)$/);
    if(cMatch&&cur){
      const name=cMatch[1]; const type=cMatch[2]; const desc=cMatch[3];
      cur.columns.push({name,type,key:type.includes("PK")?"PK":type.includes("FK")?"FK":"",description:desc,references:null});
    }
  }
  if(cur) tables.push(cur);
  return {tables,relations:extractRelations(tables)};
}

function extractRelations(tables) {
  const relations=[];
  tables.forEach(t=>{
    t.columns.forEach(c=>{
      if(c.references){
        const [refTable,refCol]=c.references.split(".");
        relations.push({fromTable:t.name,toTable:refTable,fromColumn:c.name,toColumn:refCol});
      }
    });
  });
  return relations;
}

// ---------------- Render Dictionary ----------------
function renderDictionary(model) {
  dictEl.innerHTML="";
  model.tables.forEach(t=>{
    const wrap=document.createElement("div");
    wrap.className="dict-card";
    wrap.innerHTML=`<h3>Table: ${t.name}</h3><p>${t.description}</p>`;
    const table=document.createElement("table");
    table.innerHTML="<tr><th>Column</th><th>Type</th><th>Key</th><th>Description</th></tr>";
    t.columns.forEach(c=>{
      const tr=document.createElement("tr");
      tr.innerHTML=`<td>${c.name}</td><td>${c.type}</td><td>${c.key}</td><td>${c.description||c.references||""}</td>`;
      table.appendChild(tr);
    });
    wrap.appendChild(table);
    dictEl.appendChild(wrap);
  });
}

// ---------------- Render Diagram ----------------
function renderDiagram(model) {
  boxesEl.innerHTML=""; linksSvg.innerHTML="";
  const defs=document.createElementNS("http://www.w3.org/2000/svg","defs");
  const marker=document.createElementNS("http://www.w3.org/2000/svg","marker");
  marker.setAttribute("id","arrowhead");marker.setAttribute("markerWidth","10");marker.setAttribute("markerHeight","10");
  marker.setAttribute("refX","9");marker.setAttribute("refY","5");marker.setAttribute("orient","auto");
  const path=document.createElementNS("http://www.w3.org/2000/svg","path");
  path.setAttribute("d","M0,0 L10,5 L0,10 z");path.setAttribute("fill","#4a63e7");
  marker.appendChild(path);defs.appendChild(marker);linksSvg.appendChild(defs);

  const positions={}; let i=0;
  model.tables.forEach(t=>{
    const x=80+(i%3)*220, y=40+Math.floor(i/3)*140;
    positions[t.name]={x,y};
    const box=document.createElement("div");
    box.className="node-box"; box.dataset.name=t.name;
    box.style.left=x+"px"; box.style.top=y+"px";
    box.innerHTML=`<div>${t.name}</div>`;
    boxesEl.appendChild(box);
    makeDraggable(box,()=>drawLinks(model,positions));
    i++;
  });
  drawLinks(model,positions);
}

function drawLinks(model,pos){
  const defs=linksSvg.querySelector("defs");
  linksSvg.innerHTML=""; if(defs) linksSvg.appendChild(defs);
  model.relations.forEach(r=>{
    const f=pos[r.fromTable], t=pos[r.toTable]; if(!f||!t) return;
    const mx=(f.x+t.x)/2;
    const path=document.createElementNS("http://www.w3.org/2000/svg","path");
    path.setAttribute("d",`M${f.x+60} ${f.y+20} C ${mx} ${f.y+20}, ${mx} ${t.y+20}, ${t.x+60} ${t.y+20}`);
    path.setAttribute("stroke","#4a63e7"); path.setAttribute("fill","none"); path.setAttribute("stroke-width","2");
    path.setAttribute("marker-end","url(#arrowhead)"); linksSvg.appendChild(path);
    const txt=document.createElementNS("http://www.w3.org/2000/svg","text");
    txt.textContent=`${r.fromColumn} → ${r.toColumn}`;
    txt.setAttribute("x",mx); txt.setAttribute("y",(f.y+t.y)/2 - 8);
    txt.setAttribute("text-anchor","middle"); txt.setAttribute("font-size","12");
    linksSvg.appendChild(txt);
  });
}

// ---------------- Export Helpers ----------------
async function generateCombinedSVG(){
  const clone=linksSvg.cloneNode(true);
  const svgns="http://www.w3.org/2000/svg";
  const areaRect=diagramArea.getBoundingClientRect();
  currentModel.tables.forEach(t=>{
    const domBox=document.querySelector(`.node-box[data-name="${cssEscapeSelector(t.name)}"]`);
    if(!domBox) return;
    const rect=domBox.getBoundingClientRect();
    const x=rect.left-areaRect.left, y=rect.top-areaRect.top;
    const w=rect.width, h=rect.height;
    const r=document.createElementNS(svgns,"rect");
    r.setAttribute("x",x);r.setAttribute("y",y);r.setAttribute("width",w);r.setAttribute("height",h);
    r.setAttribute("fill","#eef2ff");r.setAttribute("stroke","#4a63e7");r.setAttribute("stroke-width","2");
    clone.appendChild(r);
    const txt=document.createElementNS(svgns,"text");
    txt.setAttribute("x",x+w/2);txt.setAttribute("y",y+20);
    txt.setAttribute("text-anchor","middle");txt.setAttribute("font-weight","700");
    txt.textContent=t.name; clone.appendChild(txt);
  });
  clone.setAttribute("xmlns","http://www.w3.org/2000/svg");
  clone.setAttribute("width",diagramArea.clientWidth);
  clone.setAttribute("height",diagramArea.clientHeight);
  return new XMLSerializer().serializeToString(clone);
}

function svgToPng(svgString){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    const svgBlob=new Blob([svgString],{type:"image/svg+xml;charset=utf-8"});
    const url=URL.createObjectURL(svgBlob);
    img.onload=()=>{
      const canvas=document.createElement("canvas");
      canvas.width=diagramArea.clientWidth; canvas.height=diagramArea.clientHeight;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0); URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror=reject; img.src=url;
  });
}

function fetchCssText(){ 
  return fetch(document.querySelector("link[rel=stylesheet]").href).then(r=>r.text()).catch(()=> ""); 
}
function downloadBlob(content,filename,mime){
  const blob=typeof content==="string"?new Blob([content],{type:mime}):content;
  const url=URL.createObjectURL(blob); const a=document.createElement("a");
  a.href=url;a.download=filename;a.click(); URL.revokeObjectURL(url);
}
function downloadDataUrl(url,filename){ const a=document.createElement("a");a.href=url;a.download=filename;a.click(); }
function cssEscapeSelector(s){ return s.replace(/["'\\]/g,"\\$&"); }

// ---------------- Draggable ----------------
function makeDraggable(el,onmove){
  el.onmousedown=e=>{
    let ox=e.clientX-parseInt(el.style.left),oy=e.clientY-parseInt(el.style.top);
    document.onmousemove=ev=>{
      el.style.left=ev.clientX-ox+"px"; el.style.top=ev.clientY-oy+"px";
      onmove();
    };
    document.onmouseup=()=>{document.onmousemove=null};
  };
}
