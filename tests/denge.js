const SG=require(process.argv[2] ? require('node:path').resolve(process.argv[2]) : require('node:path').join(__dirname,'..','oyun','engine.js'));
for(let night=1;night<=5;night++){let w=0,pw=0;for(let s=1;s<=200;s++){const g=SG.newGame(night,s*7919);let ms=0;
while(!g.over){ms+=100;SG.tick(g,0.1);const W=SG.where(g);const L=Object.values(W).includes('L'),R=Object.values(W).includes('R');
// gerçekçi: ışığı ~0.4 sn yakıp bakıyor gibi küçük maliyet ekle
if(L!==g.hatchL)SG.toggle(g,'hatchL',ms);if(R!==g.hatchR)SG.toggle(g,'hatchR',ms);
if(ms%3000===0){g.power-=0.24*0.8;} }
if(g.over==='win'){w++;pw+=g.power}}console.log('gece',night,'kazanma',w/2+'%','ort kalan güç',(pw/Math.max(w,1)).toFixed(1))}
