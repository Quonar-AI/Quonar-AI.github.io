const canvas=document.getElementById('stars');
if(canvas){
 const ctx=canvas.getContext('2d');let dots=[];let frame;
 function resize(){canvas.width=innerWidth;canvas.height=innerHeight;dots=Array.from({length:Math.min(75,Math.floor(innerWidth/16))},()=>({x:Math.random()*canvas.width,y:Math.random()*canvas.height,vx:Math.random()*.35-.175,vy:Math.random()*.35-.175}));draw()}
 function draw(){ctx.clearRect(0,0,canvas.width,canvas.height);dots.forEach((a,i)=>{ctx.fillStyle='#6f8cff';ctx.fillRect(a.x,a.y,2,2);for(let j=i+1;j<dots.length;j++){const b=dots[j],d=Math.hypot(a.x-b.x,a.y-b.y);if(d<110){ctx.strokeStyle=`rgba(111,140,255,${.22*(1-d/110)})`;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}})}
 function animate(){dots.forEach(a=>{a.x+=a.vx;a.y+=a.vy;if(a.x<0||a.x>canvas.width)a.vx*=-1;if(a.y<0||a.y>canvas.height)a.vy*=-1});draw();frame=requestAnimationFrame(animate)}
 addEventListener('resize',resize);resize();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)animate();
}
const type=document.getElementById('type');
if(type&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const lines=['Something smart is on the way.','Ask anything.','Discover more.','Create something new.'];let line=0,n=0,step=1;function tick(){n+=step;type.textContent=lines[line].slice(0,n)||'\u00a0';let wait=step>0?70:35;if(n===lines[line].length){step=-1;wait=1800}else if(n===0){step=1;line=(line+1)%lines.length}setTimeout(tick,wait)}tick()}
