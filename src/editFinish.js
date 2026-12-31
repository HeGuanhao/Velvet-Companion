// All yokes and hems are measured on the rest pattern. A trim or sleeve
// rotates on its own axis, independently of the model and the camera.
const jacket=`
  float down=1.490-y;
  float body=1.-smoothstep(.08,.81,arm);
  float fore=smoothstep(.035,.084,z)*body;
  float cuff=1.-smoothstep(.054,.058,rimGap.y);
  float creaseSleeve=ridgeAt(rimGap.y-.055,.002);
  float seam=abs(ax-.133-.046*smoothstep(.153,.465,down));
  float yoke=ridgeAt(down-.129-.117*ax,.0024)*(1.-smoothstep(-.02,.046,z));
  float line=ridgeAt(seam,.0024)*body;
  float leather=.11*(woven.a-.5)+.087*(spun.r-.5);
  c*=.973+leather-.13*cuff;
  clothHeight+=.00068*leather;
  piping=.64*yoke+.24*line+.73*creaseSleeve;
  welt=creaseSleeve+.56*line+.37*yoke;
`
const chestnut=jacket+`
  float edge=.036+.022*smoothstep(.04,.45,down);
  float outside=(1.-smoothstep(edge-.006,edge+.003,ax))*fore;
  float bottom=down-.473-.018*smoothstep(.036,.165,ax);
  float hem=smoothstep(-.002,.001,bottom)*body;
  float bib=max(outside,hem);
  float cord=ridgeAt(bottom,.0023);
  float grain=threadLine(uvCloth.y*131.,.078);
  c=mix(c,dye_shirt*(.946+.043*grain),bib);
  float lap=ridgeAt(ax-.0145,.0016)*fore*smoothstep(.39,.50,down);
  c=mix(c,dye_stitch,.42*body*rowOfStitching(bottom+.006,x*132.,.001));
  c*=1.-.073*lap-.17*cord*body;
  clothHeight-=.0014*lap;
  welt*=1.-bib;
  piping=piping*(1.-bib)+cord*body;
  protectedArea=bib*.8;
`
const relay=jacket+`
  // Shoulder insert and two racing stripes on the turned cuffs.
  float apex=down-.048-.532*(ax-.152);
  float bridge=smoothstep(.086,.146,ax);
  float chevron=bridge*(1.-smoothstep(.016,.019,abs(apex)));
  float band=1.-smoothstep(-.001,.001,abs(down-.515)-.029);
  float lip=max(band*body,cuff);
  float rib=threadLine(mix(x*216.,atan(sleeveCoord.y,sleeveCoord.z+1.e-6)*7.003,arm),.116);
  float pair=max(ridgeAt(abs(down-.515)-.012,.0043)*band*body,ridgeAt(abs(rimGap.y-.028)-.010,.0037));
  float yokeStitch=rowOfStitching(abs(apex)-.012,ax*132.,.0009)*bridge;
  c=mix(c,dye_trim*(.95-.23*rib),lip);
  c=mix(c,dye_panel,max(pair,chevron)*(1.-.14*yokeStitch));
  float inset=(1.-smoothstep(.003,.008,ax))*fore*smoothstep(.432,.525,down);
  float hem=body*smoothstep(.544,.549,down);
  c=mix(c,dye_lining,max(inset,hem));
  piping+=.38*chevron+.48*pair+lip*.16*rib;
  welt+=.78*ridgeAt(abs(apex)-.019,.0018)*bridge+.41*body*ridgeAt(down-.487,.002);
`
const shadow=jacket+`
  float opening=.038+.059*smoothstep(.1,.506,down);
  float returnEdge=opening-.026;
  float ribEnd=smoothstep(.436,.48,down);
  float shirt=(1.-smoothstep(returnEdge-.004,returnEdge+.002,ax))*fore;
  float mid=(1.-smoothstep(opening-.004,opening+.006,ax))*fore;
  float hem=smoothstep(.522,.527,down)*body;
  float weltline=ridgeAt(down-.522,.0032)*body;
  float rib=threadLine(x*191.,.134);
  c=mix(c,dye_trim*(.924+.17*(woven.a-.5)-rib*.119*ribEnd),max(mid,hem));
  c=mix(c,dye_lining*(.969+.044*(spun.r-.5)),shirt);
  c=mix(c,dye_stitch,.35*fore*rowOfStitching(ax-opening-.012,down*162.,.00075));
  welt=welt*(1.-hem)+.52*weltline;
  piping=piping*(1.-hem)+.28*weltline;
`
const knit=`
  float around=atan(sleeveCoord.y,sleeveCoord.z+1.e-6);
  float body=1.-smoothstep(.14,.9,arm);
  float rib=mix(threadLine(around*6.6845,.128),threadLine(atan(x,z-.014)*21.645,.128),body);
  float grain=.16*(spun.r-.5)+.15*(woven.a-.5);
  rib*=mix(1.,.036,step(.5,finishLevel));
  grain*=mix(1.,.075,step(.5,finishLevel));
  float wrist=1.-smoothstep(.056,.06,rimGap.y);
  float seam=ridgeAt(rimGap.y-.058,.0023);
  c=mix(c,dye_trim,wrist)*(.944-.203*rib+grain+.036*wrist);
  piping=.17*rib+.38*seam;
  welt=.56*seam;
  clothHeight+=grain*.0018-.00037*rib;
`
const campus=knit+`
  float d=1.49-y;
  float facing=.066-.058*smoothstep(.04,.285,d);
  float gap=(1.-smoothstep(facing-.003,facing+.003,ax))*front;
  float band=smoothstep(.458,.463,d)*body;
  c=mix(c,dye_trim*(.935+grain-.314*rib),band);
  c=mix(c,dye_shirt*(.924+.046*threadLine(x*113.,.096)),max(gap*(1.-smoothstep(.27,.29,d)),smoothstep(.546,.55,d)*body));
  welt+=.47*ridgeAt(d-.460,.0022)*body;
  if(finishLevel>1.5){
    // The bib and tie now run below continuous turned bands.
    float lining=front*(1.-smoothstep(.069-.25*d,.086-.25*d,ax))*(1.-smoothstep(.232,.27,d));
    lining=max(lining,front*(1.-smoothstep(.067,.081,ax))*(1.-smoothstep(.028,.058,d)));
    float lower=smoothstep(.545,.548,d)*body;
    float returnRib=max(wrist,band);
    c=mix(fabricTint,dye_trim,returnRib)*(.976+grain);
    gap=clamp(max(lining,lower),0.,1.);
    c=mix(c,dye_shirt*(.93+grain*.34),gap);
  }
  protectedArea=gap;
`
const marine=`
  float d=1.392-y;
  float edge=.033+.047*smoothstep(.021,.381,d);
  float reveal=(1.-smoothstep(edge-.006,edge+.001,ax))*front;
  float hem=ridgeAt(d-.348,.002);
  float dart=ax-.102-.027*smoothstep(.15,.33,d);
  float picked=rowOfStitching(dart-.004,y*171.,.0011);
  float cuff=ridgeAt(rimGap.y-.04,.0029);
  c=mix(c,dye_stitch,(.36*picked+.23*ridgeAt(d-.344,.0011))*(1.-arm));
  c=mix(c,dye_lining*(.969+.032*threadLine(x*151.,.14)),reveal);
  welt=hem*(1.-arm)+cuff+.84*ridgeAt(dart,.0022)*(1.-arm);
  piping=.34*cuff+.57*hem*(1.-arm);
`
const petal=knit+`
  // Staggered eyelet cables with small four-stitch buds.
  vec2 q=vec2(mix(around*4.4563,atan(x,z-.024)*12.7324,body),mix(sleeveCoord.x,y,body)*21.);
  q.x+=.04*sin(q.y*6.283);
  vec2 grid=abs(fract(q+.5)-.5);
  float rope=abs(grid.x+grid.y-.5);
  float aa=clamp(.48*(fwidth(q.x)+fwidth(q.y)),.009,.22);
  float lace=(1.-smoothstep(max(.0,.058-aa),.09+aa,rope))*(1.-wrist);
  float eye=1.-smoothstep(.045,.111+aa,length(grid));
  float bud=1.-smoothstep(.09,.166+aa,length(grid));
  c=mix(c,dye_stitch,.45*lace+.26*bud);
  c*=1.-.19*eye;
  float inside=(1.-smoothstep(.009,.015,ax))*front;
  if(finishLevel>.5){
    // Small open diamonds in a quieter stockinette. Each pointelle row
    // keeps the player's accent colour, with no lace on cuffs or placket.
    vec2 vq=vec2(atan(x,z-.01)*3.819719,y*19.);
    vec2 aq=vec2(around*1.432394,frameCloth.x*19.);
    vec2 st=atLimb>.5?aq:vq;
    float w=max(fwidth(st.x),fwidth(st.y));
    float mode=(1.-smoothstep(.061,.144,w))*(1.-wrist)*(1.-inside);
    vec2 pos=abs(fract(st+.5)-.5);
    float l=pos.x+pos.y-.5;
    float line=1.-smoothstep(.006,.069+.26*w,abs(l));
    vec2 pt=abs(fract(2.*st+.5)-.5);
    float tiny=length(pt*vec2(.93,1.));
    float loop=1.-smoothstep(.039,.106+w,tiny);
    float curl=1.-smoothstep(.012,.074+.51*w,abs(tiny-.133));
    float trimLine=ridgeAt(rimGap.y-.057,.0027);
    c=mix(fabricTint,dye_trim,wrist)*(.977+grain);
    c=mix(c,dye_stitch,mode*(.355*line+.22*curl));
    c*=1.-.238*loop*mode;
    piping=.43*trimLine+mode*(.157*line+.044*curl);
    welt=.53*trimLine+.212*loop*mode;
    protectedArea=inside;
  }else{
    piping+=.71*lace+.39*bud;
    welt+=eye*.99;
  }
  c=mix(c,dye_lining,inside);
`
const wool=`
  float waist=smoothstep(.96,.969,y);
  float placket=ridgeAt(ax-.027-.021*smoothstep(.838,.97,y),.0027)*front;
  float shadow=ridgeAt(ax-.032-.021*smoothstep(.838,.97,y),.0036)*front;
  c=mix(c,dye_band,waist);
  c*=1.+.075*placket-.075*shadow;
  welt=.66*shadow;
  piping=.9*placket;
`
const denim=`
  c=diffuseColor.rgb;
  float thigh=ridgeAt(frameCloth.x-.189,.147)*smoothstep(.022,.083,frameCloth.z);
  float wash=.174*thigh+.12*ridgeAt(frameCloth.x+.012,.092);
  c*=.886+wash+.14*(woven.r-.5);
  float selvedge=(ridgeAt(frameCloth.z-.011,.0031)+ridgeAt(frameCloth.z+.001,.0017))*smoothstep(.042,.065,frameCloth.y);
  c=mix(c,dye_stitch,.21*selvedge*threadLine(y*156.,.17));
  piping=selvedge*.47;
`
const blue=denim+`
  float band=smoothstep(.902,.914,y);
  c=mix(c,dye_band,.82*band);
`
const ranger=`
  float knee=frameCloth.x+.016;
  float kneeSeam=abs(knee)-.089-.34*frameCloth.y;
  float lip=ridgeAt(kneeSeam,.002)*smoothstep(-.051,.067,frameCloth.z);
  float dust=abs(knee);
  float fade=ridgeAt(dust,.148)*smoothstep(.018,.078,frameCloth.z);
  c=c*(.977+.174*fade+.136*(spun.g-.5));
  c=mix(c,dye_stitch,.63*lip*threadLine(frameCloth.y*117.,.26));
  welt=.74*lip;
  piping=.89*ridgeAt(kneeSeam-.004,.002)*smoothstep(.0,.059,frameCloth.z);
`
const midnight=`
  float waist=smoothstep(.908,.912,y);
  c=mix(c,dye_band,waist);
  #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    c*=vColor.rgb*1.13;
  #endif
  float lip=ridgeAt(y-.618,.00125);
  c=mix(c,dye_stitch,.41*lip*threadLine(x*147.,.22));
  welt=ridgeAt(y-.908,.003);
  piping=lip*.36;
`
export const editFinish={
  chestnut,relay,shadow,campus,marine,cloud:knit,cocoa:knit,petal,
  inkfold:wool,prefect:wool,ranger,checktie:denim,midnight,iceblue:blue,highblue:blue,deepwash:blue
}
