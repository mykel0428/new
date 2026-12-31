// Iginuguhit ang lahat sa 1080x1920. g = canvas 2d context.
const PI=Math.PI,sin=Math.sin,cos=Math.cos,INK='#1d1a1f';
const rnd=n=>{const x=sin(n*127.1+3.7)*43758.5453;return x-Math.floor(x)};
const lerp=(a,b,k)=>a+(b-a)*k,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=k=>{k=cl(k);return k*k*(3-2*k)};
const hex=c=>(c=c.length===4?'#'+[...c.slice(1)].map(x=>x+x).join(''):c)&&[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),mix=(a,b,k)=>{a=hex(a);b=hex(b);return `rgb(${a.map((v,i)=>Math.round(lerp(v,b[i],k)))})`};
const dark=(c,k)=>mix(c,'#1a0f1c',k),lite=(c,k)=>mix(c,'#fff4d8',k);
// pininturahang bahagi: kulay, liwanag, at hagod ng brush
function paint(g,path,c,o={}){const {x,y,w,h}=o,n=o.n??Math.round(w*h/2600),s=o.seed||1;g.save();g.beginPath();path(g);g.fillStyle=c;g.fill();g.clip();
 const L=g.createLinearGradient(x,y,x+w*.35,y+h);L.addColorStop(0,lite(c,o.hi??.2));L.addColorStop(.55,c);L.addColorStop(1,dark(c,o.lo??.3));g.fillStyle=L;g.fillRect(x,y,w,h);
 g.lineCap='round';for(let i=0;i<n;i++){const X=x+rnd(i+s*31)*w,Y=y+rnd(i*1.7+s*57)*h,l=(20+rnd(i+s)*90)*(o.k||1),a=o.dir==='v'?PI/2:(rnd(i+9)-.5)*.35;g.globalAlpha=.05+rnd(i+77)*.09;g.strokeStyle=rnd(i+5)>.5?lite(c,.55):dark(c,.55);g.lineWidth=(3+rnd(i+2)*13)*(o.k||1);g.beginPath();g.moveTo(X,Y);g.lineTo(X+cos(a)*l,Y+sin(a)*l);g.stroke()}
 g.restore();if(o.lw!==0){g.beginPath();path(g);g.strokeStyle=INK;g.lineWidth=o.lw??7;g.lineJoin='round';g.stroke()}}
const R=(x,y,w,h,r=0)=>g=>g.roundRect(x,y,w,h,r),P=(...p)=>g=>{g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath()};
const box=(g,c,x,y,w,h,o={})=>paint(g,R(x,y,w,h,o.r||0),c,{x,y,w,h,...o}),poly=(g,c,p,o={})=>{const X=p.filter((_,i)=>!(i%2)),Y=p.filter((_,i)=>i%2),x=Math.min(...X),y=Math.min(...Y);paint(g,P(...p),c,{x,y,w:Math.max(...X)-x,h:Math.max(...Y)-y,...o})};
const oval=(g,c,x,y,a,b,o={})=>paint(g,g=>g.ellipse(x,y,a,b,o.rot||0,0,7),c,{x:x-a,y:y-b,w:a*2,h:b*2,...o});
const text=(g,t,x,y,s,c,f='Poppins',al='center')=>{g.font=`${s}px ${f}`;g.textAlign=al;g.fillStyle=c;g.fillText(t,x,y)};
const glow=(g,x,y,r,c,a)=>{const G=g.createRadialGradient(x,y,0,x,y,r);G.addColorStop(0,c.replace('A',a));G.addColorStop(1,c.replace('A',0));g.fillStyle=G;g.fillRect(x-r,y-r,r*2,r*2)};

/* ---- tauhan ---- (x,y) = paa. s = laki */
const WHO={nilo:{skin:'#f6dfc4',hair:'#221d2b',style:'boy',top:'#d9622b',bot:'#38507a',shoe:'#7a4a2b'},
 nanay:{skin:'#f3d9bd',hair:'#8f8a93',style:'bun',top:'#3f8f86',bot:'#3f8f86',duster:1,shoe:'#c4405c'},
 rosa:{skin:'#eccfae',hair:'#4a2a22',style:'curl',top:'#8a4fa3',bot:'#e0b04a',shoe:'#3a7f5a',apron:1}};
function limb(g,pts,w){g.strokeStyle=INK;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(...pts[0]);g.quadraticCurveTo(...pts[1],...pts[2]);g.stroke()}
function man(g,who,o){const W=WHO[who],{x,y,s=1,t=0,turn=0,mood='flat',talk=0,sit=0,tear=0,look=0}=o,b=sin(t*2.3+x)*3,ph=o.walk?t*7:0;
 g.save();g.translate(x,y);g.scale(s,s);
 g.fillStyle='rgba(20,8,20,.28)';g.beginPath();g.ellipse(10,4,150,24,0,0,7);g.fill();
 const by=sit?-120:-190,bh=300,tilt=(o.tilt||0)+(o.walk?sin(ph)*.02:0);
 // binti
 if(!sit)for(const d of [-1,1]){const st=o.walk?sin(ph+(d>0?PI:0)):0,fx=d*48+st*62,fy=-Math.max(0,o.walk?cos(ph+(d>0?PI:0)):0)*26;limb(g,[[d*42,by-10],[d*46+st*20,by/2],[fx,fy-22]],17);oval(g,W.shoe,fx+(turn>=0?16:-16),fy-12,40,15,{n:3,lw:6})}
 g.translate(0,b*.5+(o.walk?-Math.abs(sin(ph))*8:0));g.rotate(tilt);
 const top=by-bh;
 const hand=(d,p)=>{const [ex,ey,hx,hy]=p;limb(g,[[d*78,top+62],[ex,ey],[hx,hy]],19);g.fillStyle=INK;g.beginPath();g.arc(hx,hy,18,0,7);g.fill();return[hx,hy]};
 const L=o.armL||[-150,top+170,-118,top+285+b],Rr=o.armR||[150,top+170,118,top+285-b];
 if(o.backL)hand(-1,L);
 // katawan
 const w0=78,w1=W.duster?122:100,body=g=>{g.moveTo(-w0,top+30);g.quadraticCurveTo(0,top-14,w0,top+30);g.lineTo(w1,by+8);for(let i=0;i<4;i++)g.quadraticCurveTo(w1-w1/2*(i+.5),by+(i%2?10:30),w1-w1/2*(i+1),by+10);g.closePath()};
 paint(g,body,W.top,{x:-w1,y:top,w:w1*2,h:bh+40,n:34,k:.8,lw:9,lo:.42});
 g.save();g.beginPath();body(g);g.clip();
 if(W.duster){for(let i=0;i<26;i++){const X=-110+rnd(i)*220,Y=top+50+rnd(i+40)*260;g.fillStyle=i%2?'#f6d86b':'#f3a7b4';for(let k=0;k<5;k++){g.beginPath();g.arc(X+cos(k*1.26)*8,Y+sin(k*1.26)*8,5.5,0,7);g.fill()}g.fillStyle='#fff';g.beginPath();g.arc(X,Y,4,0,7);g.fill()}g.strokeStyle='#fff2d8';g.lineWidth=9;g.beginPath();g.moveTo(-60,top+22);g.quadraticCurveTo(0,top+66,60,top+22);g.stroke()}
 else{paint(g,R(-120,by-72,240,120),W.bot,{x:-120,y:by-72,w:240,h:120,n:12,lw:7});
  if(W.apron)paint(g,R(-62,top+96,124,300,20),'#f1e4c8',{x:-62,y:top+96,w:124,h:300,n:12,lw:6});
  else{g.strokeStyle=INK;g.lineWidth=6;g.beginPath();g.moveTo(-40,top+18);g.lineTo(0,top+64);g.lineTo(40,top+18);g.stroke();g.strokeStyle=dark(W.top,.4);g.strokeRect(24,top+96,38,42)}}
 g.restore();
 if(sit)for(const d of [-1,1]){limb(g,[[d*50,by-4],[d*62+20*turn,by+40],[d*60+34*turn,-22]],17);oval(g,W.shoe,d*60+50*turn,-12,40,15,{n:3,lw:6})}
 if(o.held&&o.heldBack)o.held(g,Rr[2],Rr[3]);
 if(!o.backL)hand(-1,L);hand(1,Rr);if(o.held&&!o.heldBack)o.held(g,Rr[2],Rr[3]);
 // ulo
 g.translate(0,top-92);g.rotate((o.nod||0)+sin(t*1.7+x)*.012);const r=122,fx=turn*30;
 const hair=(p,o2)=>paint(g,p,W.hair,{x:-170,y:-190,w:340,h:340,n:40,k:.7,lw:9,hi:.28,...o2});
 if(W.style==='bun'){hair(g=>{g.ellipse(-turn*46,-132,52,46,0,0,7)});hair(g=>{g.ellipse(-turn*10,-14,136,132,0,0,7)})}
 const curls=(L)=>{for(const p of [1,0])for(const [X,Y,q] of L){g.fillStyle=p?INK:W.hair;g.beginPath();g.arc(X,Y,q+(p?5:-4),0,7);g.fill();if(!p){g.strokeStyle='rgba(255,220,190,.16)';g.lineWidth=5;g.beginPath();g.arc(X,Y,q*.55,PI,PI*1.7);g.stroke()}}};
 if(W.style==='curl')curls([...Array(11)].map((_,i)=>{const a=PI*.86+i*PI*1.28/10;return[cos(a)*122,sin(a)*118,46]}));
 if(W.style==='boy')hair(g=>{g.ellipse(-turn*12,-12,134,130,0,0,7)});
 paint(g,g=>g.ellipse(turn*8,10,r,r-6,0,0,7),W.skin,{x:-r,y:-r,w:r*2,h:r*2.1,n:16,k:.7,lw:9,hi:.5,lo:.3});
 g.save();g.beginPath();g.ellipse(turn*8,10,r-3,r-9,0,0,7);g.clip();g.fillStyle='rgba(120,70,100,.16)';g.beginPath();g.ellipse(-turn*70-20,60,100,96,0,0,7);g.fill();g.restore();
 if(W.style==='boy')hair(g=>{g.moveTo(-132,2);g.quadraticCurveTo(-150,-120,-60,-140);g.lineTo(-70,-172);g.lineTo(-22,-148);g.lineTo(-6,-186);g.lineTo(26,-150);g.lineTo(66,-172);g.lineTo(66,-138);g.quadraticCurveTo(148,-112,134,4);g.quadraticCurveTo(108,-44,92+fx,-66);g.lineTo(52+fx,-46);g.lineTo(30+fx,-78);g.lineTo(-10+fx,-48);g.lineTo(-36+fx,-78);g.lineTo(-70+fx*.6,-44);g.quadraticCurveTo(-112,-40,-132,2);g.closePath()});
 if(W.style==='bun')hair(g=>{g.moveTo(-128,14);g.quadraticCurveTo(-128,-128,4,-132);g.quadraticCurveTo(134,-126,132,14);g.quadraticCurveTo(104,-58,12+fx,-86);g.quadraticCurveTo(-92,-56,-128,14);g.closePath()});
 if(W.style==='curl')curls([...Array(6)].map((_,i)=>[-86+i*36,-92+Math.abs(i-2.5)*13,34]));
 // mukha
 const E={flat:[0,0],happy:[-6,-.1],sad:[4,.36],cry:[8,.44],angry:[6,-.32],shock:[-18,.05],tired:[4,.14],love:[0,.24]}[mood],blink=(t*.27+rnd(x))%1<.03,closed=blink||mood==='cry'&&o.shut||mood==='happy'&&o.shut;
 for(const d of [-1,1]){const ex=fx+d*40,ey=0;g.strokeStyle=INK;g.lineCap='round';
  if(closed){g.lineWidth=8;g.beginPath();mood==='happy'?g.arc(ex,ey+8,17,PI*1.1,PI*1.9):g.arc(ex,ey-8,17,PI*.12,PI*.88);g.stroke()}
  else{const big=mood==='shock'?1.25:1;g.fillStyle='#fff';g.beginPath();g.ellipse(ex,ey,22*big,27*big,0,0,7);g.fill();g.lineWidth=5;g.stroke();g.fillStyle=INK;g.beginPath();g.arc(ex+turn*8+look*4,ey+(o.down?9:2),mood==='shock'?8:13,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(ex+turn*8+look*4+5,ey+(o.down?4:-3),4.5,0,7);g.fill();
   if(mood==='tired'||mood==='sad'||mood==='cry'){g.fillStyle=W.skin;g.beginPath();g.ellipse(ex,ey-24,24,mood==='tired'?22:10,0,0,7);g.fill();g.lineWidth=5;g.beginPath();g.moveTo(ex-22,ey-(mood==='tired'?4:15)+(d<0?5:-5));g.lineTo(ex+22,ey-(mood==='tired'?4:15)+(d<0?-5:5));g.stroke()}}
  g.lineWidth=who==='nilo'?10:7;g.save();g.translate(ex,-46+E[0]*1);g.rotate(d*E[1]);g.beginPath();g.moveTo(-23,3);g.quadraticCurveTo(0,-8,23,3);g.stroke();g.restore();
  if(who!=='nilo'){g.strokeStyle='rgba(110,60,60,.45)';g.lineWidth=4;g.beginPath();g.arc(ex,ey+16,26,PI*.2,PI*.75);g.stroke()}
  if(tear){g.fillStyle='rgba(120,190,235,.92)';for(let k=0;k<2;k++){const u=(t*.42+k*.5+d*.13+1)%1;g.globalAlpha=tear*(1-u*.6);g.beginPath();const tx=ex+d*6,ty=ey+28+u*78;g.moveTo(tx,ty-15);g.quadraticCurveTo(tx+11,ty+5,tx,ty+9);g.quadraticCurveTo(tx-11,ty+5,tx,ty-15);g.fill()}g.globalAlpha=1;g.strokeStyle='rgba(150,205,240,.6)';g.lineWidth=7;g.beginPath();g.moveTo(ex+d*6,ey+30);g.lineTo(ex+d*9,ey+88);g.stroke()}}
 g.strokeStyle='rgba(90,40,40,.7)';g.lineWidth=5;g.beginPath();g.arc(fx+turn*14,24,9,PI*.1,PI*.9);g.stroke();
 g.fillStyle='rgba(230,110,100,.22)';for(const d of [-1,1]){g.beginPath();g.ellipse(fx+d*70,36,20,13,0,0,7);g.fill()}
 const my=62,sad=['sad','cry','tired'].includes(mood);g.strokeStyle=INK;g.lineWidth=8;
 if(talk>.1){g.fillStyle='#4a1420';g.beginPath();g.ellipse(fx,my,(sad?20:26)+talk*6,5+talk*21,0,0,7);g.fill();g.stroke();if(talk>.35){g.fillStyle='#fff';g.fillRect(fx-15,my-talk*20,30,7)}}
 else if(mood==='shock'){g.fillStyle='#4a1420';g.beginPath();g.ellipse(fx,my+2,12,16,0,0,7);g.fill();g.stroke()}
 else{g.beginPath();if(mood==='happy'){g.fillStyle='#fff';g.arc(fx,my-14,34,.12,PI-.12);g.closePath();g.fill();g.stroke()}else if(mood==='love'){g.arc(fx,my-16,24,.35,PI-.35);g.stroke()}else if(sad){g.arc(fx,my+22,22,PI*1.17,PI*1.83);g.stroke()}else{g.moveTo(fx-19,my);g.lineTo(fx+19,my+(mood==='angry'?-3:0));g.stroke()}}
 if(o.lamp){g.save();g.beginPath();g.ellipse(turn*8,10,r,r-6,0,0,7);g.clip();glow(g,o.lamp[0],o.lamp[1],170,o.lamp[2],.55);g.restore()}
 g.restore()}

/* ---- gamit ---- */
const phone=(g,x,y,k,rot,o={})=>{g.save();g.translate(x,y);g.rotate(rot);g.scale(k,k);box(g,'#26242e',-46,-86,92,172,{r:14,n:2,lw:6});g.fillStyle=o.off?'#15141b':'#cfeaf3';g.beginPath();g.roundRect(-38,-72,76,142,6);g.fill();if(!o.off){g.fillStyle='#fff';g.beginPath();g.roundRect(-32,-40,60,26,7);g.fill();g.fillStyle='#3f8f86';g.fillRect(-26,-30,44,6)}g.restore()};
const oldPhone=(g,x,y,k,rot,msg)=>{g.save();g.translate(x,y);g.rotate(rot);g.scale(k,k);box(g,'#2f4a78',-44,-100,88,200,{r:20,n:6,lw:6});box(g,'#bfe08a',-33,-82,66,64,{r:5,n:3,lw:5});if(msg){g.fillStyle='#22361a';g.font='10px Poppins';g.textAlign='center';msg.forEach((m,i)=>g.fillText(m,0,-62+i*16))}for(let i=0;i<12;i++)box(g,'#dfe6ef',-34+i%3*24,-4+Math.floor(i/3)*23,19,15,{r:5,n:0,lw:3});g.restore()};
const plate=(g,x,y,k,food=1)=>{oval(g,'#f4f1ea',x,y,150*k,44*k,{n:6,lw:7*k+1});oval(g,'#e4ded1',x,y-3*k,104*k,28*k,{n:4,lw:4});if(food){paint(g,g=>{g.moveTo(x-78*k,y);g.quadraticCurveTo(x-60*k,y-84*k,x-4*k,y-80*k);g.quadraticCurveTo(x+50*k,y-74*k,x+58*k,y);g.closePath()},'#fbf8ef',{x:x-80*k,y:y-84*k,w:140*k,h:84*k,n:10,k:.4,lw:6*k});paint(g,g=>{g.ellipse(x+60*k,y-20*k,52*k,30*k,-.25,0,7);g.moveTo(x+104*k,y-34*k);g.lineTo(x+140*k,y-58*k);g.lineTo(x+146*k,y-44*k);g.lineTo(x+108*k,y-20*k)},'#b5622a',{x:x+8*k,y:y-60*k,w:140*k,h:70*k,n:8,k:.4,lw:6*k})}};
const bag=(g,x,y,k)=>{g.save();g.translate(x,y);g.scale(k,k);g.strokeStyle='#e9e2d2';g.lineWidth=9;g.beginPath();g.arc(-20,8,30,PI,0);g.stroke();g.beginPath();g.arc(22,8,30,PI,0);g.stroke();poly(g,'#f0e6cf',[-76,24,78,24,92,176,-88,176],{n:14,lw:7});g.fillStyle='#d23a2a';g.font='34px Poppins';g.textAlign='center';g.fillText('LITSON',0,88);g.fillText('MANOK',0,124);g.fillStyle='rgba(180,110,30,.25)';g.beginPath();g.ellipse(-30,150,34,18,0,0,7);g.fill();g.restore()};
const book=(g,x,y,k,rot=0)=>{g.save();g.translate(x,y);g.rotate(rot);g.scale(k,k);box(g,'#c4405c',-70,-92,140,184,{r:8,n:12,lw:7});box(g,'#fbf4e2',-46,-60,92,54,{r:4,n:3,lw:4});g.fillStyle=INK;g.font='24px Caveat';g.textAlign='center';g.fillText('Para kay',0,-38);g.fillText('Nilo',0,-15);g.fillStyle='#7d2338';g.fillRect(-70,-92,16,184);g.restore()};
module.exports={PI,sin,cos,INK,rnd,lerp,cl,ease,mix,dark,lite,paint,box,poly,oval,text,glow,man,phone,oldPhone,plate,bag,book,limb,R,P};
