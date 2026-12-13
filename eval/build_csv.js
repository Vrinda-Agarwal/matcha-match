// Regenerates places.csv from app/data.json (original rows preserved in places_original.csv)
const fs=require('fs');const d=JSON.parse(fs.readFileSync(__dirname+'/../app/data.json','utf8'));
const q=(s)=>'"'+String(s??'').replace(/"/g,'""')+'"';
const F=['matcha_quality_perception','sweetness','bitterness','flavour_style','price_band','seating_ambience','aesthetics','area'];
const rows=[['id','name','area_text',...F,'rating_value','rating_count','rating_platform','rating_date','review_text_status','sources','her_rating'].map(q).join(',')];
const v=(p,f)=>{const e=p.features[f];return e?(Array.isArray(e[0])?e[0].join('|'):e[0]):''};
d.places.forEach(p=>{const r=p.rating||{};rows.push([p.id,p.name,p.area,...F.map(f=>v(p,f)),r.value??'',r.count??'',r.platform??'',r.date??'',p.reviews,p.src.map(k=>d.sources[k].url||d.sources[k].label).join(' ; '),d.her_labels[p.id]||''].map(q).join(','))});
d.labelled_only.forEach(p=>rows.push([p.id,p.name,'',...F.map(f=>v(p,f)),'','','','','her note only (not rankable)',p.src_note,p.her_rating].map(q).join(',')));
fs.writeFileSync(__dirname+'/../places.csv',rows.join('\n')+'\n');console.log(rows.length-1+' rows');
