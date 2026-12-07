// Converts a purchased print-and-play card PDF into a Markdown deck, in the host's browser.
// The caller passes in pdfjs, which is loaded only when someone imports a PDF.
const plural = {relationship:'Relationships',need:'Needs',object:'Objects',location:'Locations'};
function writeSections(title, sections) {
  return '# '+title+'\n'+Object.entries(sections).map(([key,cards])=>'\n## '+key+'\n'+cards.map(c=>'- '+c+'\n').join('')).join('');
}
async function cells(document,pageNumber) {
  const page = await document.getPage(pageNumber);
  const items = (await page.getTextContent()).items;
  return Array.from({length:8},(_,slot)=>{
    const left = 54+252*(slot%2), bottom = 576-180*Math.floor(slot/2);
    return items.filter(i=>i.str?.trim() && i.transform[4]>=left && i.transform[4]<left+252 && i.transform[5]>=bottom && i.transform[5]<bottom+180)
      .map(i=>({text:i.str.trim(),x:i.transform[4]-left,y:i.transform[5]-bottom,upright:i.transform[0]>0}))
      .sort((a,b)=>Math.abs(a.y-b.y)<1 ? a.x-b.x : b.y-a.y);
  });
}
const words = parts => parts.map(i=>i.text).join(' ').replace(/\s+/g,' ').trim();
// The back of the credits card lists Kickers: a title, an introduction, then one paragraph per suggested Scene.
function kickers(parts) {
  const lines = [];
  for (const part of parts.filter(p=>p.upright)) {
    const last = lines.at(-1);
    if (last && Math.abs(last.y-part.y)<1) last.text += ' '+part.text;
    else lines.push({...part});
  }
  if (!/^kickers$/i.test(lines[0]?.text)) return [];
  const paragraphs = [];
  lines.slice(1).forEach((line,i,rest)=>{
    if (!i || rest[i-1].y-line.y > 10.5) paragraphs.push([]);
    paragraphs.at(-1).push(line.text);
  });
  return paragraphs.slice(1).map(p=>p.join(' ').replace(/\s+/g,' '));
}
export async function convertPDF(pdfjs,data,filename) {
  const task = pdfjs.getDocument({data:new Uint8Array(data),useSystemFonts:true,isEvalSupported:false,stopAtErrors:true});
  try {
    const doc = await task.promise;
    if (doc.numPages !== 14) throw Error('Expected a 14-page, double-sided 2019 print-and-play card deck.');
    const first = await cells(doc,1);
    if (words(first[0]).toLowerCase().includes('aftermath total')) {
      const sections = {'Positive outcomes':[],'Negative outcomes':[],'Positive aftermath':[],'Negative aftermath':[]};
      for(let page=2;page<=14;page+=2) {
        const faces = page===2 ? first : await cells(doc,page-1);
        const backs = await cells(doc,page);
        for (const [slot,parts] of backs.entries()) {
          const text = words(parts);
          const ending = text.replace(/(\d)\s+\+/g,'$1+').match(/^aftermath\W+(red|blue)\s*(\d+)(?:-\d+|\+)?\s+(.+)$/i);
          if (ending) {
            sections[(ending[1].toLowerCase()==='red'?'Negative':'Positive')+' aftermath'].push(ending[2]+' | '+ending[3]);
            continue;
          }
          const sign = words(faces[slot^1]).replace(/\s/g,'').toLowerCase();
          if (sign !== 'positive' && sign !== 'negative') continue;
          const value = text.match(/\+\s*([1-5])/);
          const prompt = words(parts.filter(p=>p.y<108)).replace(/^([A-Z ]+)\s*:/,(_,label)=>label.replace(/ /g,'')+':');
          if (!value || !prompt) throw Error('Unreadable Outcome on page '+page+'.');
          sections[(sign==='positive'?'Positive':'Negative')+' outcomes'].push(value[1]+' | '+prompt);
        }
      }
      if (Object.values(sections).some((cards,i)=>cards.length !== (i<2?16:10))) throw Error('Incomplete Engine deck.');
      return writeSections('Fiasco Engine',sections);
    }
    const sections = Object.fromEntries(Object.values(plural).map(s=>[s,[]]));
    const footer = words(first[1].filter(i=>i.y>12 && i.y<20));
    const title = footer.match(/^(.*?)\s+FIASCO Playset$/i)?.[1] || filename.replace(/^.*[\\/]/,'').replace(/\.pdf$/i,'').replace(/^Fiasco_|_PNP_.*$/gi,'').replace(/_/g,' ');
    let opening = [];
    for(let page=1;page<=13;page+=2){
      const sheet = page===1 ? first : await cells(doc,page);
      const backs = await cells(doc,page+1);
      for(const [slot,parts] of sheet.entries()){
        const index = Math.floor(page/2)*8+slot;
        if(!index) opening = kickers(backs[slot^1]);
        if(index<1 || index>49) continue;
        const heading = words(parts.filter(i=>i.y>125)).toLowerCase().replace(/\s/g,'');
        const text = words(parts.filter(i=>i.y>21 && i.y<=125));
        if (!Object.hasOwn(plural,heading) || !text) throw Error('Unsupported card layout on page '+page+', card '+(slot+1)+'.');
        // Duplex sheets swap columns. Each back repeats its name upside down.
        const name = words(backs[slot^1].filter(i=>i.upright)).replace(/([“‘"])\s+/g,'$1');
        sections[plural[heading]].push(name ? text+'\n  Name: '+name : text);
      }
    }
    if (Object.values(sections).some((cards,i)=>cards.length!==[18,13,9,9][i])) throw Error('Incomplete playset.');
    if (opening.length) sections.Kickers = opening;
    return writeSections(title,sections);
  } finally { await task.destroy(); }
}
