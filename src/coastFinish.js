// West collection. Wrap the print on each panel in rest space, using
// whole motifs around the armhole. Keep thread and ink in separate layers.
const palm=`
  float sleeveMask=smoothstep(.31,.61,sleeveCoord.w);
  float phi=atan(x*.76,z-.024);
  float psi=atan(sleeveCoord.y,sleeveCoord.z);
  vec2 printUV=mix(vec2(phi*1.27324,(y-1.)*6.48),vec2(psi*.477465,frameCloth.x*5.5),sleeveMask);
  float layer=0.;
  for(int l=0;l<2;l++){
    vec2 coord=printUV+vec2(.45,.63)*float(l);
    float row=floor(coord.y);
    coord.x+=row*.47;
    vec2 cell=floor(coord);
    float seed=fract(sin(dot(vec2(mod(cell.x,mix(8.,3.,step(.5,sleeveMask))),cell.y),vec2(28.03,6.8)))*152.9);
    float angle=(seed-.5)*1.57+(l==0?.57:-.82)+step(.62,seed)*3.14159;
    vec2 leaf=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(fract(coord)-.5);
    float reach=.485-.094*seed;
    float t=clamp(leaf.y/reach,-1.,1.);
    float stem=leaf.x+.131*(t*t-.56);
    float span=(.158+.042*seed)*pow(max(0.,1.-t*t),.81)*(1.-.29*t);
    float v=min(1.52,abs(stem)/max(.0002,span));
    float vein=t*7.8-v*(1.54-.34*abs(t))+.09*sin(t*39.)+step(0.,stem)*.5;
    float grain=abs(fract(vein)-.5);
    float edge=.008+min(.097,fwidth(stem)*.54);
    float rib=1.-smoothstep(.004,.007+edge,abs(stem));
    float split=(1.-smoothstep(.015,.22,grain))*smoothstep(.04,.77,v);
    float blade=1.-smoothstep(-edge,edge,abs(stem)-span*(1.-split*.83));
    float ink=max(blade,rib)*(1.-smoothstep(reach-.027,reach,abs(leaf.y)));
    float feather=1.-smoothstep(.04,.15,abs(fract(vein+.3)-.5));
    vec3 pigment=mix(dye_panel,dye_accent,step(.63,seed)*.76);
    pigment*=.86+rib*.29+feather*.19-.17*v*blade+.084*sign(stem)*blade;
    float density=ink*(.70-.20*float(l))*(1.-.62*layer);
    c=mix(c,pigment,density);
    layer=max(layer,ink);
  }
  c*=.96+.19*(spun.r-.5);
  float yoke=ridgeAt(y-1.335+.24*ax,.0017)*(1.-smoothstep(-.062,.005,z))*(1.-arm);
  float lock=rowOfStitching(y-1.340+.24*ax,x,.0035)*yoke;
  welt+=yoke;
  clothHeight+=.00021*layer+.00041*lock;
`
const harbor=`
  float ribColumn=atan(x*.77,z-.022)*35.0141;
  float yarn=fineLine(ribColumn,.34);
  float trough=fineLine(ribColumn+.50,.117);
  float catchLight=fineLine(ribColumn+.28,.052);
  float moss=spun.g-.5;
  c*=.956+.102*yarn-.168*trough+.11*catchLight+.18*moss;
  clothHeight+=.00049*(yarn-.61*trough+.38*catchLight+.14*moss);
  float flatLock=ridgeAt(abs(z-.028)-.004,.0026)*smoothstep(.12,.16,ax);
  welt+=flatLock;
`
function gabardine(open){
  return `
    float pick=fineLine((x+.56*y)*393.,.181);
    float seam=ridgeAt(ax-.092+.101*(y-1.12),.0015)*(1.-arm);
    float coatFace=smoothstep(.042,.088,z)*(1.-arm);
    float breakLine=${open?'.052+smoothstep(1.17,1.32,y)*.014':'.047'};
    float bib=${open?'1.-smoothstep(-.002,.001,ax-breakLine)':'1.-smoothstep(.002,.006,ax-(y-1.189)*.419)'};
    float centre=coatFace*bib;
    c*=.963+.057*pick+.12*(woven.r-.5)-seam*.109;
    c=mix(c,dye_lining*(.9+.06*pick),centre);
    protectedArea=max(protectedArea,centre);
    clothHeight-=.00068*seam;
    welt+=ridgeAt(y-1.274-.09*ax,.0017)*(1.-smoothstep(-.042,.01,z))*(1.-arm);
  `
}
export const coastFinish={palm,harbor,scout:gabardine(false),duster:gabardine(true)}
