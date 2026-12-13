// Compact GIF89a encoder. Map to a fixed ink palette off the main thread.
let width,height,colors,cache;
const bytes=[];
function word(n){bytes.push(n&255,n>>8);}
function ascii(s){for(const char of s)bytes.push(char.charCodeAt(0));}
function start(options){
  width=options.width;height=options.height;
  cache=new Int16Array(32768).fill(-1);
  const palette=options.palette.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
  const paper=palette[0];
  colors=[paper];
  for(const ink of palette.slice(1)){
    for(let a=1;a<=7;a++)colors.push(ink.map((v,i)=>Math.round(paper[i]+(v-paper[i])*a/7)));
  }
  ascii('GIF89a');word(width);word(height);bytes.push(0xf5,0,0,...colors.flat());
  bytes.push(33,255,11);ascii('NETSCAPE2.0');bytes.push(3,1,0,0,0);
}
function index(r,g,b){
  const n=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
  if(cache[n]>=0)return cache[n];
  let min=Infinity;
  for(let i=0;i<64;i++){
    const c=colors[i],d=(r-c[0])**2+(g-c[1])**2+(b-c[2])**2;
    if(d<min){min=d;cache[n]=i;}
  }
  return cache[n];
}
function encode(data){
  bytes.push(33,249,4,4,5,0,0,0,44,0,0,0,0);word(width);word(height);bytes.push(0,6);
  const dict=new Map(),packed=[];
  let bits=7,next=66,acc=0,count=0;
  function write(code){
    acc|=code<<count;count+=bits;
    while(count>=8){packed.push(acc&255);acc>>>=8;count-=8;}
    if(next===(1<<bits)&&bits<12)bits++;
  }
  write(64);
  let prefix=index(data[0],data[1],data[2]);
  for(let i=4;i<data.length;i+=4){
    const pixel=index(data[i],data[i+1],data[i+2]),key=prefix*64+pixel;
    if(dict.has(key)){prefix=dict.get(key);continue;}
    write(prefix);
    if(next<4096)dict.set(key,next++);
    else{write(64);dict.clear();bits=7;next=66;}
    prefix=pixel;
  }
  write(prefix);write(65);
  if(count)packed.push(acc&255);
  for(let i=0;i<packed.length;i+=255){
    const block=packed.slice(i,i+255);bytes.push(block.length,...block);
  }
  bytes.push(0);
}
onmessage=({data})=>{
  if(data.palette)start(data);
  else if(data.buf)encode(new Uint8Array(data.buf));
  else if(data.finish){bytes.push(59);const file=new Uint8Array(bytes);postMessage(file,[file.buffer]);}
};
