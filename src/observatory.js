// The same sky continues from the invitation into the six timed scenes.
const points = [[56,250],[160,184],[247,235],[319,121],[446,141],[557,80],[680,175],[812,98],[926,169],[1026,136],[1080,248],[1240,162],[1355,253]]
export function sky(c,t,podium=false) {
  c.save()
  c.globalCompositeOperation='screen'
  const light=c.createLinearGradient(0,0,0,520)
  light.addColorStop(0,'#5227a500')
  light.addColorStop(.42,podium?'#ffbc7344':'#39d4c02e')
  light.addColorStop(1,'#36e3ff00')
  c.fillStyle=light
  for (let i=0;i<180;i++) {
    const x=8*i, y=212+62*Math.sin(x*.007+t*.36)+55*Math.cos(x*.012-t*.13)
    c.globalAlpha=.38+.25*Math.sin(i*1.413)+.3*Math.cos(i*.07+t)
    c.beginPath()
    c.moveTo(x,y+96)
    c.lineTo(x+16,y+86)
    c.lineTo(x+130,-30)
    c.lineTo(x+100,-30)
    c.fill()
  }
  c.globalAlpha=1
  c.lineWidth=1.3
  c.strokeStyle=podium?'#ffca8590':'#70f7df66'
  c.beginPath()
  points.forEach(([x,y],i)=>{
    const k=Math.min(1, Math.max(0,(t-i*.18)*3))
    if(!k) return
    const [px,py]=points[i-1] || points[0]
    c.lineTo(px+(x-px)*k,py+(y-py)*k)
  })
  c.stroke()
  points.forEach(([x,y],i)=>{
    if(t<i*.18)return
    c.save()
    c.translate(x,y)
    const r=4+2*Math.cos(t*2-i)+(podium?4:0)
    c.fillStyle=podium?'#ffe296':'#a8fff3'
    c.shadowColor=c.fillStyle
    c.shadowBlur=16
    c.beginPath()
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4, len=j%2?r*.25:r
      c.lineTo(len*Math.cos(a),len*Math.sin(a)*1.5)
    }
    c.fill()
    c.restore()
  })
  c.restore()
}

export const chart = `<svg class="orbit" viewBox="0 0 600 600" aria-hidden="true">
 <g transform="translate(300,300)" fill="none" stroke="currentColor">
 <circle r="260" opacity=".33"/><circle r="275" stroke-dasharray="1 11" stroke-width="8"/>
 <circle r="237" opacity=".4" stroke-dasharray="2 4"/>
 ${Array.from({length:12},(_,i)=>'<path transform="rotate('+30*i+')" d="M0 -258v-30m-5 15h10"/>').join('')}
 <path d="M-266 0 Q0 -420 266 0 Q0 420 -266 0Z" transform="rotate(-28)" opacity=".48"/>
 <path d="M-266 0 Q0 -420 266 0 Q0 420 -266 0Z" transform="rotate(28)" opacity=".48"/>
 <circle cx="260" r="7" fill="currentColor"/><circle cy="-260" r="6" fill="currentColor"/>
 </g></svg>`
