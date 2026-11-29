class ChapelSpace {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.camera = { x: 360, z: 430 };
    this.yaw = 0;
    this.focalLength = 385;
    this.screenCenterY = 332;
    this.followDistance = 340;
    this.grain = this.makeGrain();
    this.scenes = [0, 1, 2].map(room => this.build(room));
  }

  face(scene, points, color) {
    scene.push({ points, color });
  }

  box(scene, x, z, width, length, height, color, base = 0) {
    const a = x - width / 2, b = x + width / 2, c = z - length / 2, d = z + length / 2;
    const e = base, f = base + height;
    const [front, side, top] = color;
    this.face(scene, [[a,e,d],[b,e,d],[b,f,d],[a,f,d]], front);
    this.face(scene, [[b,e,c],[a,e,c],[a,f,c],[b,f,c]], front);
    this.face(scene, [[a,e,c],[a,e,d],[a,f,d],[a,f,c]], side);
    this.face(scene, [[b,e,d],[b,e,c],[b,f,c],[b,f,d]], side);
    this.face(scene, [[a,f,d],[b,f,d],[b,f,c],[a,f,c]], top);
  }

  makeGrain() {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 128;
    const brush = sheet.getContext('2d');
    const pixels = brush.createImageData(128, 128);
    let seed = 27;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const value = seed >>> 24;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value > 127 ? 255 : 0;
      pixels.data[i + 3] = value % 31;
    }
    brush.putImageData(pixels, 0, 0);
    return this.ctx.createPattern(sheet, 'repeat');
  }

  roof(scene, x, z, halfWidth, halfDepth, base, rise) {
    const left = x - halfWidth, right = x + halfWidth;
    const front = z + halfDepth, back = z - halfDepth, ridge = base + rise;
    this.face(scene, [[left,base,front],[right,base,front],[x,ridge,front]], '#68606a');
    this.face(scene, [[left,base,back],[left,base,front],[x,ridge,front],[x,ridge,back]], '#424454');
    this.face(scene, [[right,base,front],[right,base,back],[x,ridge,back],[x,ridge,front]], '#303444');
    for(let i=1;i<10;i++){
      const t=i/10, h=base+rise*t;
      for(const side of [-1,1]){
        const edge=x+side*halfWidth*(1-t);
        this.box(scene,edge,z,1.7,halfDepth*2,1.2,['#575364','#525363','#606372'],h);
      }
    }
  }

  arch(scene, x, z, base, radius, shaft, stone, glass) {
    const outer=radius+5;
    const outline=(angle,r)=>[x+Math.cos(angle)*r,base+shaft+Math.sin(angle)*r,z];
    this.face(scene, [[x-radius,base,z],[x+radius,base,z],[x+radius,base+shaft,z],[x-radius,base+shaft,z]], glass[0]);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/10, b=(i+1)*Math.PI/10;
      this.face(scene, [[x,base+shaft,z],outline(a,radius),outline(b,radius)], glass[1+i%2]);
      this.face(scene, [outline(a,radius),outline(a,outer),outline(b,outer),outline(b,radius)],stone[i%stone.length]);
    }
    for(const side of [-1,1]){
      this.box(scene,x+side*(radius+2.5),z,5,6,shaft,stone,base);
    }
    this.box(scene,x,z+1,2,2,shaft+radius,stone,base);
  }

  rounded(scene, x, z, base, height, rings, colors) {
    const outline=(ring,side)=>{
      const a=side*2*Math.PI/8;
      return [x+Math.cos(a)*ring[0],base+height*ring[2],z+Math.sin(a)*ring[1]];
    };
    for(let row=0;row<rings.length-1;row++){
      for(let side=0;side<8;side++){
        this.face(scene,[outline(rings[row],side+1),outline(rings[row],side),
          outline(rings[row+1],side),outline(rings[row+1],side+1)], colors[side%colors.length]);
      }
    }
  }

  build(room) {
    const world = [], ground = [], lights = [];
    const stone = ['#827a72','#555767','#a69a88'];
    const dark = ['#39323b','#282639','#564454'];
    const gold = ['#ddad68','#976645','#ffe1a4'];
    const wood = ['#694839','#462e2c','#9b6e51'];
    const glass = ['#d0a66c','#61578c','#a6bace'];
    const leaves = ['#283e43','#172e36','#466054'];
    const box = (...args) => this.box(world, ...args);
    const cross = (x,z,base,size) => {
      box(x,z,6*size,6,40*size,gold,base);
      box(x,z,25*size,6,6*size,gold,base+24*size);
    };
    const lamp = (x,z) => {
      box(x,z,5,5,48,dark);
      box(x,z,12,12,13,gold,48);
      box(x,z,17,17,5,dark,61);
      lights.push([x,53,z]);
    };
    for (let z=35; z<790; z+=44) {
      for (let x=-170; x<930; x+=52) {
        const paved=room===1 || (room===0 ? Math.abs(x-360)<185 : z>280 && Math.abs(x-360)<180);
        const colors=paved
          ? room===1 ? ['#65564f','#6b5d55','#716158'] : ['#626369','#69686c','#737075']
          : ['#26383c','#304244','#2c3c41'];
        const color=colors[(Math.abs(x+z)*7)%3];
        this.face(ground, [[x,0,z+43],[x+51,0,z+43],[x+51,0,z],[x,0,z]], color);
      }
    }
    if (room === 0) {
      box(360,145,290,176,136,stone);
      box(360,165,110,147,215,stone);
      this.roof(world,360,145,153,94,136,69);
      this.roof(world,360,165,59,77,215,77);
      cross(360,165,291,0.9);
      for(let row=0;row<12;row++){
        const base=row*10;
        for(const x of [252,468]){
          box(x,234,69,1,0.65,['#635d60','#625a5a','#847a71'],base);
          for(let joint=0;joint<3;joint++)
            box(x-23+joint*23+(row%2)*8,234,0.8,1,10,['#695e5d','#625a5a','#847a71'],base);
        }
      }
      this.arch(world,360,241,7,29,55,stone,wood);
      this.arch(world,360,242,151,15,27,stone,glass);
      for(const x of [256,464]){
        this.arch(world,x,236,37,14,42,stone,['#b78d62','#e1ae6d','#b17b62']);
        lights.push([x,66,240]);
      }
      for(let i=0;i<4;i++) box(360,258-i*5,104,35-i*5,3+i*3,stone);
      for (const x of [140,573]) lamp(x,328);
      lamp(104,566);
      box(132,590,73,26,12,wood);
      box(132,602,73,7,25,wood,12);
    } else if (room === 1) {
      box(360,108,640,26,231,stone);
      this.arch(world,360,125,104,50,52,stone,['#3f444d','#535970','#49495f']);
      for(const x of [244,476]){
        this.arch(world,x,126,72,24,73,stone,['#8b6d91','#ab8e77','#5f8497']);
        lights.push([x,109,128]);
      }
      for(const z of [180,282,384,486,588]){
        for(const x of [158,562]){
          box(x,z,19,17,191,stone);
          box(x,z,24,23,6,stone,183);
        }
        for(let segment=0;segment<19;segment++){
          const angle=(segment+0.5)*Math.PI/19;
          box(360+202*Math.cos(angle),z,14,10,13,stone,184+104*Math.sin(angle));
        }
        box(360,z,47,17,4,wood,146);
        for(const x of [343,360,377]){
          box(x,z,3,3,10,gold,149);
          lights.push([x,160,z]);
        }
      }
      for(const x of [48,672]){
        box(x,394,23,593,218,stone);
        for(let i=0;i<5;i++) {
          const z=142+i*72;
          box(x===48?64:656,z,6,39,95,glass,84);
          box(x===48?68:652,z+28,17,16,188,stone);
        }
      }
      box(360,218,230,94,7,stone);
      box(360,222,110,34,30,stone,7);
      box(360,222,122,42,5,['#e2d3bd','#a79788','#fff0d6'],37);
      cross(360,124,80,2);
      for (let i=0;i<5;i++) {
        const z=322+i*35, offset=120+i*9;
        for (const x of [360-offset,360+offset]) {
          box(x,z,116,21,13,wood);
          box(x,z+9,116,7,24,wood,13);
          box(x,z+13,116,2,2,['#ab7854','#704c38','#bd9066'],34);
          for(const end of [-1,1])box(x+end*55,z,6,24,23,wood);
        }
      }
      box(110,506,82,54,74,wood);
      box(110,535,91,7,7,wood,72);
      box(110,536,50,4,59,dark);
      for(let i=0;i<7;i++)box(92+i*6,539,3,3,34,wood,18);
      box(134,539,5,5,5,gold,32);
      lamp(173,518);
      box(649,270,45,28,30,dark);
      for(let i=0;i<5;i++) box(632+i*8,276,3,4,9,gold,30);
    } else {
      box(360,191,168,75,62,stone);
      box(302,209,35,56,96,stone);
      box(418,209,35,56,96,stone);
      this.arch(world,360,235,31,52,39,stone,['#4d5155','#505357','#3d494b']);
      for(let i=0;i<13;i++){
        const a=i*Math.PI/12;
        box(360+64*Math.cos(a),228,18,19,11,stone,62+55*Math.sin(a));
      }
      box(360,238,55,19,6,stone,5);
      const robe = ['#d0d8dd','#8499ac','#f5e9d7'];
      this.rounded(world,360,239,12,62,[[14,9,0],[10,7,0.62],[7,6,0.83],[4,4,1]],robe);
      lights.push([360,44,241]);
      for(const x of [227,493]) lamp(x,289);
      for(const z of [450,550,650]){
        lamp(560,z);
        box(520,z,52,78,0.3,stone);
      }
      for(let i=0;i<22;i++) {
        const x= (i%2 ? 470 : 154) + (i*23)%90;
        const z=221+(i*17)%95;
        box(x,z,16,10,5,leaves);
        box(x,z,5,4,4,[i%3===0?'#dabb87':'#aa7886','#637878','#e9bda1'],6);
      }
    }
    if(room!==1) {
      for(let i=0;i<16;i++){
        const x=(i%2 ? 560 : 35)+(i*53)%120;
        const z=90+(i*61)%320;
        box(x,z,8,8,21,wood);
        this.rounded(world,x,z,20,80,[[9,11,0],[20,17,0.27],[17,16,0.57],[5,5,0.9],[0,0,1]],leaves);
        this.rounded(world,x+12,z-8,31,50,[[3,4,0],[14,12,0.4],[8,8,0.8],[0,0,1]],leaves);
      }
    }
    return { world, ground, lights };
  }

  // The camera looks down the path at a fixed pitch and can orbit left and right.
  view([x,y,z]) {
    const dx=x-this.camera.x, dz=z-this.camera.z;
    const lateral=dx*this.cos-dz*this.sin;
    const forward=-(dx*this.sin+dz*this.cos)+this.followDistance;
    return [lateral, (y-172)*0.87+forward*0.493, forward*0.87-(y-172)*0.493];
  }

  groundPoint(px, py) {
    const vertical=(this.screenCenterY-py)/this.focalLength;
    const forward=172*(0.87+vertical*0.493)/(0.493-vertical*0.87);
    const depth=forward*0.87+172*0.493;
    const lateral=(px-360)*depth/this.focalLength;
    const along=this.followDistance-forward;
    return { x:this.camera.x+lateral*this.cos+along*this.sin,
      y:this.camera.z-lateral*this.sin+along*this.cos };
  }

  drawFaces(faces) {
    const visible=[];
    for (const face of faces) {
      let points=face.points.map(point=>this.view(point));
      // Clip polygons at the near plane before perspective division.
      const clipped=[];
      for(let i=0;i<points.length;i++) {
        const from=points[i], to=points[(i+1)%points.length];
        if (from[2]>=32) clipped.push(from);
        if ((from[2]>=32)!==(to[2]>=32)) {
          const t=(32-from[2])/(to[2]-from[2]);
          clipped.push([from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t,32]);
        }
      }
      if(clipped.length<3) continue;
      const depth=clipped.reduce((sum,p)=>sum+p[2],0)/clipped.length;
      points=clipped.map(([x,y,z])=>[360+x*this.focalLength/z,this.screenCenterY-y*this.focalLength/z]);
      const [a,b,c]=points;
      const winding=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(winding>=0) continue;
      visible.push({ points, depth, color:face.color });
    }
    visible.sort((a,b)=>b.depth-a.depth);
    const ctx=this.ctx;
    for(const {points,color} of visible) {
      ctx.beginPath(); ctx.moveTo(...points[0]);
      for(const point of points.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fillStyle=color;
      ctx.fill();
    }
  }

  draw(room, x, z, phase, moving, stations, selected, candles, pose = {seated:0, praying:0}) {
    this.camera.x+=(x-this.camera.x)*0.12;
    this.camera.z+=(z-this.camera.z)*0.12;
    this.cos=Math.cos(this.yaw); this.sin=Math.sin(this.yaw);
    const ctx=this.ctx;
    const sky=ctx.createLinearGradient(0,0,0,530);
    sky.addColorStop(0,room===1?'#302735':'#101e39');
    sky.addColorStop(0.7,room===1?'#62524d':'#46536b');
    sky.addColorStop(1,'#272d38');
    ctx.fillStyle=sky; ctx.fillRect(0,0,720,530);
    if(room!==1){
      const mx=550-this.yaw*220;
      const moon=ctx.createRadialGradient(mx,65,9,mx,65,60);
      moon.addColorStop(0,'#f4e0b674'); moon.addColorStop(1,'#f4e0b600');
      ctx.fillStyle=moon; ctx.fillRect(mx-60,5,120,120);
      ctx.beginPath(); ctx.arc(mx,65,13,0,Math.PI*2); ctx.fillStyle='#f4e0b6'; ctx.fill();
    }
    const {ground,world,lights}=this.scenes[room];
    this.drawFaces(ground);
    const actors=[...world];
    for(const p of stations){
      const glow=p===selected ? '#ffe0a0' : '#aa926f';
      this.box(actors,p.x,p.y,13,8,1,[glow,glow,glow]);
    }
    if(room===1 && candles){
      for(let i=0;i<Math.min(5,candles);i++)
        this.box(actors,632+i*8,276,3,3,6,['#ffbc58','#ffcb63','#fff0a2'],39);
    }
    const stride=moving?Math.sin(phase):0;
    const {seated,praying}=pose;
    const hips=12+seated*5;
    const knees=z-seated*9;
    const head=z-praying*4;
    const shoulders=hips+15-seated*8;
    const trousers=['#344354','#232d3c','#536371'];
    const coat=['#4b6d7f','#364f66','#6f9097'];
    const skin=['#e4b48d','#a97768','#f1c49b'];
    this.box(actors,x,knees,23,14,0.4,['#302e37','#302e37','#34333c']);
    for(const side of [-1,1]){
      const offset=side*stride*5*(1-seated);
      const footX=x+side*4;
      this.box(actors,footX,knees+offset,6,6,12,trousers);
      this.box(actors,footX,knees+offset-1,6,9,4,['#27232a','#1f1d25','#433741']);
      if(seated>0.15)this.box(actors,footX,z-seated*4.5,6,seated*10+2,6,trousers,hips-6);
      const elbowX=x+side*(9-praying*3);
      this.box(actors,elbowX,z-offset*0.6-praying*3,4,5,12-seated*3,coat,hips+1);
      if(praying>0.08){
        this.box(actors,x+side*(7-praying*3),z-4-praying*3,5,6,4,coat,shoulders-5);
        this.box(actors,x+side*(7-praying*5),z-5-praying*3,4,5,5,skin,shoulders-4+praying*3);
      }
    }
    this.rounded(actors,x,z,hips,17-seated*8,[[7,5,0],[8,5,0.76],[5,3,1]],coat);
    this.box(actors,x,z,14,11,4,['#c3955f','#9a6948','#e0b57c'],shoulders);
    this.rounded(actors,x,head,shoulders+2-praying*3,13,[[3,3,0],[6,5,0.36],[6,5,0.72],[3,3,1]],skin);
    this.rounded(actors,x,head+1,shoulders+10-praying*3,8,[[6,5,0],[6,5,0.37],[3,3,0.88],[0,0,1]],['#4d3940','#312934','#67505a']);
    this.drawFaces(actors);
    for(const lamp of lights){
      const [lx,ly,depth]=this.view(lamp);
      if(depth<32)continue;
      const px=360+lx*this.focalLength/depth;
      const py=this.screenCenterY-ly*this.focalLength/depth;
      const radius=Math.min(40,6800/depth);
      const halo=ctx.createRadialGradient(px,py,1,px,py,radius);
      halo.addColorStop(0,'#ffd18b4b');
      halo.addColorStop(0.35,'#ffc27728');
      halo.addColorStop(1,'#ffc27700');
      ctx.fillStyle=halo;
      ctx.fillRect(px-radius,py-radius,2*radius,2*radius);
    }
    if(this.grain){
      ctx.fillStyle=this.grain;
      ctx.fillRect(0,0,720,530);
    }
    const edges=ctx.createRadialGradient(360,265,170,360,265,475);
    edges.addColorStop(0,'#0b101a00');
    edges.addColorStop(1,'#0b101a80');
    ctx.fillStyle=edges;
    ctx.fillRect(0,0,720,530);
  }
}
