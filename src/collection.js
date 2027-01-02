import {editFinish} from './editFinish.js'
import {coastFinish} from './coastFinish.js'
import {seoulFinish} from './seoulFinish.js'

// Decorative construction lines are tied to bind-space coordinates.
// They stay on the same panel through a gesture, a seated correction or a dye.
const box=`
  float x=original.x,ax=abs(x),y=original.y,z=original.z;
  float front=smoothstep(.051,.108,z)*(1.-smoothstep(.17,.235,ax));
  float arm=frameCloth.w;
  float welt=0., piping=0., metal=0.;
  vec3 c=fabricTint;
`
const zip=`
  float teeth=threadLine(y*205.,.26);
  float track=1.-smoothstep(.006,.008,ax);
  float cord=ridgeAt(ax-.0033,.00155);
  c=mix(c,dye_trim*.64,track*front);
  c=mix(c,vec3(.68,.66,.61),front*cord*(.45+.45*teeth));
  clothHeight+=front*(cord*.00147-track*.00062);
  metal=max(metal,cord*front*teeth);
`
const end=`
  c*=1.-.18*welt;
  c+=vec3(.09)*metal;
  if(metal>0.)glossy=max(glossy,metal*.31);
  clothHeight+=.0019*piping-.0012*welt+.0025*metal;
  diffuseColor.rgb=c;
  protectedArea=max(protectedArea,metal*.91);
`
const baseball=`
  // A set-in sleeve has a curved armscye, with a proud piped cord
  // between the panels and a line of lock-stitch on either side.
  float armhole=ax+.042*(1.46-y)+.095*abs(z-.02)-.190;
  float colorBlock=smoothstep(-.0016,.0016,armhole)*smoothstep(1.171,1.25,y)+
    arm*(1.-smoothstep(1.171,1.25,y));
  // Smooth the contrast sleeve like cowhide, but leave the body in melton.
  float hide=colorBlock*(.971+.029*spun.a);
  c=mix(c,dye_sleeves*(.812+.071*lintLevel),hide);
  glossy=.124*hide;
  float wrist=1.-smoothstep(.044,.047,rimGap.y);
  float base=(1.-smoothstep(.981,.984,y))*(1.-arm);
  float neck=1.-smoothstep(.018,.022,rimGap.x);
  float band=max(neck,max(base,wrist));
  float d=mix(.984-y,rimGap.y,wrist);
  d=mix(d,rimGap.x*2.,neck);
  float rails=ridgeAt(d-.012,.0037)+ridgeAt(d-.024,.0028);
  float ribPhase=mix(x*157.,atan(sleeveCoord.y,sleeveCoord.z)*11.46,wrist);
  float ribWidth=fineLine(ribPhase,.198);
  c=mix(c,mix(dye_trim,dye_sleeves,rails)*(.997-.162*ribWidth),band);
  clothHeight+=band*.00051*(1.-ribWidth);
  glossy*=1.-band;
  float seam=ridgeAt(armhole,.0023)*smoothstep(1.20,1.26,y);
  float channel=abs(armhole)-.0061;
  float stitch=rowOfStitching(channel,(y+.54*z)*160.,.00085)*smoothstep(1.20,1.26,y);
  c=mix(c,dye_accent*.72,seam*.7);
  c=mix(c,mix(dye_sleeves,dye_trim,colorBlock),stitch*.48);
  // Stop both furrows above the underarm with the piping itself.
  float needle=ridgeAt(channel,.0013)*smoothstep(1.20,1.26,y);
  clothHeight+=.00272*seam+.00077*stitch-.00071*needle;
  c*=1.-.18*needle;
  protectedArea=.53*hide*(1.-max(band,seam));
  float placket=(1.-smoothstep(.014,.016,ax))*front;
  c=mix(c,dye_trim,placket);
  // The snaps and slant pockets are cut and sewn onto the shell in
  // trimmings.js. A second mark in the print would drift as the waist moves.
  piping=placket+band*.56;
  welt=seam+.56*ridgeAt(ax-.014,.0014)*front;
  // Two stitched chevrons on the left chest.
  vec2 emblem=vec2(x-.097,y-1.342);
  float chevron=abs(emblem.x)-.48*(emblem.y+.034);
  float area=smoothstep(-.032,-.030,emblem.y)*(1.-smoothstep(.029,.031,emblem.y))*front;
  float cordon=1.-smoothstep(.006,.008,abs(chevron));
  c=mix(c,dye_accent,area*cordon);
  c=mix(c,dye_sleeves,area*ridgeAt(chevron,.0048));
  float satin=fineLine((emblem.x*sign(emblem.x)+.47*emblem.y)*381.,.231);
  c*=1.-.181*satin*area*cordon;
  piping+=area*cordon*(.92+.16*satin);
`

const racing=male=>`
  float neckY=${male?'1.532':'1.405'};
  float down=neckY-y;
  float yoke=down-.073+.42*ax-.835*pow(ax,2.);
  float accent=(1.-smoothstep(.023,.025,abs(yoke)))*(1.-smoothstep(.21,.27,ax));
  // Both arms use the same outward-facing angular sector. The piping
  // follows its edge in millimetres even as the sleeve narrows at the wrist.
  vec2 radial=sleeveCoord.yz/max(.001,length(sleeveCoord.yz));
  float outer=dot(radial,vec2(.9165,.4));
  float seamDist=(outer-.824)*length(sleeveCoord.yz)*1.76;
  float aa=clamp(.56*fwidth(seamDist),.00068,.003);
  float insert=smoothstep(-aa,aa,seamDist);
  float stripe=insert*arm;
  float stripe2=(1.-smoothstep(.0018,.0018+aa,abs(seamDist+.0046)))*arm;
  float cap=ridgeAt(abs(yoke)-.031,.0029)*(1.-arm);
  float panel=ax-${male?'.152-.033*cos((down-.25)*15.)':'.099-.031*smoothstep(1.064,1.206,y)-.028*(1.-smoothstep(.927,1.051,y))-.037*smoothstep(1.21,1.278,y)'};
  // The side insert belongs to the trunk. End it below the armhole
  // instead of letting the light fabric wrap around the inner biceps.
  float gusset=(1.-smoothstep(${male?'.171,.211':'.148,.178'},ax))*smoothstep(${male?'.20,.251':'.16,.202'},down);
  float flank=smoothstep(-.001,.001,panel)*gusset;
  float sidePanel=flank*(1.-smoothstep(.09,.126,abs(z-.022)));
  float border=ridgeAt(panel+.004,.0025)*gusset;
  float collar=1.-smoothstep(.023,.026,rimGap.x);
  float cuff=1.-smoothstep(.044,.048,rimGap.y);
  float hem=(1.-smoothstep(${male?'.980,.985':'1.012,1.017'},y))*(1.-arm);
  float shield=max(collar,max(cuff,hem));
  c=mix(c,dye_panel*.76,max(accent,max(stripe,sidePanel)));
  c=mix(c,dye_accent,clamp(stripe2+cap+border,0.,1.));
  c=mix(c,dye_trim,shield);
  float knitPhase=mix(atan(x,z-.016)*29.9211,atan(radial.x,radial.y)*10.3451,cuff);
  float ribbing=fineLine(knitPhase,.166)*shield;
  float channel=ridgeAt(rimGap.y-.044,.0019)+ridgeAt(rimGap.x-.025,.0018);
  c*=1.+.057*shield-.207*ribbing-.117*channel;
  clothHeight+=.00026*ribbing-.00043*channel;
  float stitch=rowOfStitching(seamDist-.004,sleeveCoord.x*172.,.00078)*arm*(1.-shield);
  float reflective=ridgeAt(seamDist+.0046,.00161)*arm*(1.-shield);
  float tape=ridgeAt(abs(yoke)-.028,.0011)*(1.-arm);
  float twin=rowOfStitching(seamDist-.0072,sleeveCoord.x*172.+.5,.00065)*arm*(1.-shield);
  c*=1.-.22*stitch-.117*twin-.104*tape;
  glossy=.149*reflective+.084*tape;
  clothHeight+=.00031*twin-.00037*tape;
  clothHeight+=.00052*stitch+.00112*stripe2-.00074*ridgeAt(seamDist,.00154)*arm;
  welt=border+cap*.27+.23*stripe2;
  piping=shield+stripe*.27;
  // Two offset, tipped zipper pockets with a bar tack at the end.
  ${zip}
`

const cardi=`
  // Continue the V all the way up the shirt stand. A horizontal colour
  // boundary through the point would read like a second, broken collar.
  float gap=(y-1.244)*.357+.001;
  float roll=ax-gap;
  float inset=(1.-smoothstep(-.0015,.0015,roll))*front;
  // Only the real shirt stand is ivory behind the V. A horizontal height
  // mask also dyed pieces of the knitted shoulder on both sides.
  float collar=step(.438,uvCloth.x)*step(uvCloth.x,.474)*step(.297,uvCloth.y)
    *step(uvCloth.y,.552)*step(1.39,y)*step(ax,.11);
  float crossBand=abs(sleeveCoord.x+.094);
  float aa=clamp(.56*fwidth(crossBand),.00056,.0025);
  float wrist=(1.-smoothstep(.017-aa,.017+aa,crossBand))*arm;
  float phase=atan(sleeveCoord.y,sleeveCoord.z)*84.;
  float cable=cos(phase)*(1.-smoothstep(1.13,3.2,fwidth(phase)));
  // The base shirt has an extra internal edge at the elbow. Follow the
  // wrist along the forearm instead of treating that overlap as a cuff.
  float cuff=(1.-smoothstep(-.216,-.213,frameCloth.x))*arm;
  float selvedge=ridgeAt(crossBand-.017,.00115)*arm;
  float lineIn=ridgeAt(crossBand-.013,.00094)*arm;
  float shirt=max(inset,collar);
  float lapel=1.-smoothstep(.023,.026,abs(roll-.012));
  float edge=mix(1.-smoothstep(.017,.02,ax),lapel,smoothstep(1.243,1.270,y))*front;
  float band=(1.-smoothstep(.99,.998,y))*(1.-arm);
  float cols=mix(x*118.,phase/6.2831853,step(.5,arm));
  float rib=fineLine(cols,.144);
  float inner=fineLine(cols+.182,.089);
  c*=.922+.135*rib-.088*inner;
  clothHeight+=.000226*(rib-.69*inner)*(1.-smoothstep(.12,.39,fwidth(cols)));
  float foldIn=ridgeAt(y-.992,.0015)*(1.-arm);
  c*=1.-foldIn*.24;
  c=mix(c,dye_trim*(.972+.11*cable*cuff+.131*rib*band),max(cuff,max(edge,band)));
  c=mix(c,dye_shirt*.701,shirt);
  c=mix(c,dye_shirt*(.729+.043*cable+.061*rib),wrist);
  c*=1.-.15*selvedge-.048*lineIn;
  clothHeight+=.00084*wrist-.00065*selvedge+.00022*lineIn+.00136*cuff;
  float seam=ridgeAt(roll-.024,.0025)*front;
  // Buttons and buttonholes follow the raised placket mesh.
  piping=edge*1.6+band*.6;
  welt=seam;
  protectedArea=max(shirt,.59*wrist);
`

const boucle=`
  float xEdge=.016+.037*smoothstep(1.226,1.437,y);
  float channel=ax-xEdge;
  float trim=1.-smoothstep(.007,.009,abs(channel));
  float pipingY=(1.-smoothstep(.018,.020,rimGap.y));
  float body=1.-smoothstep(-.001,.001,channel);
  c=mix(c,dye_trim,.49*front*body);
  c=mix(c,dye_trim,max(trim*front,pipingY));
  vec2 lattice=uvCloth*vec2(71.,96.);
  // A two-tone bouclé with a loose, irregular pick. Keep the brighter
  // yarn within the checks instead of drawing an even square grid.
  vec2 laid=lattice+.036*(woven.gb-.5);
  float tweed=fineLine(laid.x,.105)+fineLine(laid.y,.166);
  float thread=fineLine(laid.x*.5,.043)*(.76+.48*spun.r);
  float trimEdge=max(trim*front,pipingY);
  float twist=fineLine(y*188.+x*71.,.29);
  c*=.829+.248*tweed+.205*thread;
  c+=.021*thread;
  c*=1.+trimEdge*.143*(twist-.58);
  clothHeight+=.00036*trimEdge*twist+.00024*tweed;
  vec2 pkt=vec2(ax-.095,y-1.171);
  float flap=(1.-smoothstep(.040,.044,abs(pkt.x)))*(1.-smoothstep(.007,.009,abs(pkt.y)))*front;
  float buttonGap=mod(y-1.048+.031,.062)-.031;
  vec2 q=vec2(x,buttonGap)/.007;
  float buttons=front*(1.-smoothstep(.87,1.1,length(q)))*(1.-smoothstep(1.259,1.282,y))*smoothstep(1.006,1.027,y);
  c=mix(c,dye_trim,flap);
  float pin=flap*(1.-smoothstep(.005,.007,length(pkt)));
  c=mix(c,dye_metal*(.88+.31*clamp(q.y,-1.,1.)),max(buttons,pin));
  metal=max(buttons,pin);
  welt=flap*.4+.4*trim*front;
  piping=pipingY+trim*front+flap;
`

const sailor=`
  float drop=1.405-y;
  // Keep a fixed number of parallel woven bands on each piece.
  // Match the stripe to the top of the binding. The sleeve has its
  // own turnback at the cuff, so the stripe never jumps over an armhole.
  float ribbon=abs(drop-.192);
  float stripe=1.-smoothstep(.0024,.0036,ribbon);
  float sleeveLine=1.-smoothstep(.0019,.0029,abs(rimGap.y-.036));
  stripe=mix(stripe,sleeveLine,smoothstep(.34,.41,sleeveCoord.w));
  float base=(1.-smoothstep(1.193,1.195,y))*(1.-smoothstep(.34,.41,sleeveCoord.w));
  float band=max(1.-smoothstep(.023,.025,rimGap.y),base);
  c=mix(c,dye_trim,clamp(stripe,0.,1.));
  float pocketEdge=mix(drop-.192,rimGap.y-.036,smoothstep(.34,.41,sleeveCoord.w));
  float bindingStitch=fineLine(warpLine.x*8.,.275)*ridgeAt(abs(pocketEdge)-.005,.001);
  float ribs=fineLine(warpLine.x*6.,.25);
  c=mix(c,dye_trim*(.77-.091*ribs),band);
  c=mix(c,dye_trim,.34*bindingStitch);
  piping=band*(.68+.12*ribs)+.29*stripe+.14*bindingStitch;
`

const cargo=`
  float cuff=1.-smoothstep(.121,.136,y);
  float rib=threadLine(atan(frameCloth.z,frameCloth.y)*13.,.24);
  c=mix(c,dye_panel*(.74+.18*rib),cuff);
  float panelEdge=ridgeAt(frameCloth.z-.014,.0038)*smoothstep(.05,.081,frameCloth.y);
  c=mix(c,dye_panel,panelEdge*.93);
  c=mix(c,dye_accent,panelEdge*threadLine(y*137.,.26)*.14);
  piping=cuff*.6+panelEdge;
`
const runner=`
  float band=smoothstep(.909,.914,y);
  float outside=smoothstep(.032,.052,frameCloth.y);
  float rail=abs(frameCloth.z-.007);
  float stripe=ridgeAt(rail-.009,.005)*outside;
  c=mix(c,dye_side,stripe);
  c=mix(c,dye_band,band);
  piping=band+.48*stripe;
`
export const panelFinish=Object.fromEntries(Object.entries({
  ...seoulFinish,
  ...editFinish,
  ...coastFinish,
  varsity:baseball,apex:racing(true),circuit:racing(false),cardigan:cardi,
  boucle,marina:sailor,cargo,runner,
  resort:`
    // Linen with grouped warp ends, a piping cord and a two-needle hem.
    float warp=fineLine(warpLine.x*4.,.082);
    float fleck=fineLine(warpLine.y*6.,.105)*smoothstep(.55,.70,spun.r);
    float slub=(woven.a-.5)*(.48+warp)+.19*fleck;
    c*=.97+.27*slub;
    clothHeight+=.00029*slub;
    float tip=ridgeAt(rimGap.y-.028,.0027)+ridgeAt(rimGap.y-.035,.0014);
    float band=1.-smoothstep(.968,.972,y);
    float stay=front*ridgeAt(ax-.017,.0015);
    c=mix(c*.88,dye_accent,clamp(.098*warp+.14*fleck+tip,0.,1.));
    c=mix(c,dye_trim,.13*band+.42*stay);
    float tuck=ridgeAt(y-.972,.0022);
    float hem=rowOfStitching(y-.966,x*170.,.00087);
    float shirtStay=(1.-arm)*front*ridgeAt(ax-.026,.00093);
    c*=1.-.092*shirtStay;
    piping=tip+.38*stay+.072*warp+.118*shirtStay;
    welt=tuck+hem*.71;
  `,
  polo:`
    // A compact piqué body with a tipped cuff and an elastic waistband.
    float shoulder=(1.-arm)*smoothstep(1.237,1.297,y);
    float seam=ax-.157-.173*(y-1.291);
    float piping1=ridgeAt(seam,.002)*shoulder;
    float cuffLine=ridgeAt(rimGap.y-.025,.0031)+ridgeAt(rimGap.y-.033,.0018);
    // Classically staggered piqué cells. The trough is fully opaque.
    vec2 pick=warpLine*vec2(6.,7.);
    float f=.5-.5*cos(pick.y*6.283185)*cos(pick.x*6.283185+cos(pick.y*3.14159));
    float resolve=1.-smoothstep(.195,.48,max(fwidth(pick.x),fwidth(pick.y)));
    float cell=(f-.5)*resolve;
    float line=ridgeAt(seam-.0042,.00097)*shoulder;
    c=mix(c*(.875+.159*cell),dye_accent,clamp(cuffLine+.72*piping1,0.,1.));
    c*=1.-.131*line;
    clothHeight+=.000205*cell-.00035*line;
    piping=piping1+.6*cuffLine;
    welt=ridgeAt(y-1.112,.0018)*(1.-arm)*.26;
  `,
  sprint:`
    // Contrast raglan yoke with an inset lengthwise speed stripe.
    float down=1.40-y;
    float axis=ax-.047-1.06*down-.029*smoothstep(.026,.097,z);
    float insert=smoothstep(-.003,.003,axis);
    float seam=ridgeAt(axis+.006,.0025)*(1.-arm);
    // A continuous strip on the outside of each sleeve. Do not
    // project two separate ribbons through both sides of the arm.
    float radius=max(length(sleeveCoord.yz),.004);
    float ribbon=(dot(sleeveCoord.yz,vec2(.930,.367))-.839*radius)*1.84;
    float width=clamp(.53*fwidth(ribbon),.00057,.0034);
    float centre=smoothstep(-width,width,ribbon);
    float bias=ridgeAt(ribbon+.0057,.00197);
    float edgeTack=rowOfStitching(ribbon-.0032,sleeveCoord.x*172.,.00078);
    float loose=1.-smoothstep(.042,.044,rimGap.y);
    float colorPanel=mix(insert,centre,arm);
    c=mix(c,dye_panel,colorPanel*.87);
    c=mix(c,dye_accent,max(seam,bias*arm));
    float ridge=fineLine(atan(sleeveCoord.y,sleeveCoord.z+1.e-6)*11.141,.18);
    c*=1.-arm*(.202*edgeTack+.137*ridgeAt(ribbon,.00164));
    clothHeight+=arm*(.00047*edgeTack-.00062*ridgeAt(ribbon,.00158));
    c=mix(c,dye_trim*(.9-.19*ridge),loose);
    float tip=ridgeAt(rimGap.y-.028,.0023)+ridgeAt(rimGap.y-.035,.0017);
    c=mix(c,dye_accent,tip*.86);
    float border=front*ridgeAt(ax-.012,.0031);
    piping=tip*.46+seam+.63*arm*bias+loose*ridge*.63;
    welt=.59*seam+.32*arm*centre+.82*border;
    ${zip}
  `,
  bermuda:`
    float crease=frameCloth.y-.016+.081*(y-.881);
    float knife=frameCloth.y+.017+.044*(y-.881);
    float release=smoothstep(.698,.844,y)*smoothstep(.042,.084,frameCloth.z);
    float raised=(ridgeAt(crease,.006)+ridgeAt(knife,.008))*release;
    float underfold=(ridgeAt(crease+.012,.004)+ridgeAt(knife+.013,.006))*release;
    float stitch=rowOfStitching(crease+.013,y*172.,.00089)*front*smoothstep(.834,.891,y);
    c=mix(c,dye_stitch,stitch*.68)*(1.+raised*.126);
    piping=.44*raised;
    welt=underfold;
  `,
  dash:`
    float above=frameCloth.x;
    float path=frameCloth.z-.012-.029*smoothstep(-.30,.22,above)
      +.034*exp(-pow((abs(above-.081)/.143),2.));
    float outer=smoothstep(.027,.069,frameCloth.y);
    float rib=threadLine(atan(frameCloth.z,frameCloth.y)*13.,.19);
    float cuff=1.-smoothstep(.109,.119,frameCloth.w);
    float stripe=outer*(1.-cuff)*(1.-smoothstep(.0023,.0041,abs(path)));
    float side=outer*(1.-cuff)*(1.-smoothstep(.005,.009,path+.014));
    float tip=ridgeAt(frameCloth.w-.072,.009)+ridgeAt(frameCloth.w-.037,.009);
    c=mix(c,dye_band,side*.73+cuff*(.78+.2*rib));
    c=mix(c,dye_side,max(stripe,tip));
    c=mix(c,dye_accent,max(outer*ridgeAt(path-.009,.0021)*(1.-cuff),ridgeAt(frameCloth.w-.055,.008)));
    welt=outer*ridgeAt(path+.007,.0024)+ridgeAt(frameCloth.w-.117,.005);
    piping=stripe+tip*.35+cuff*rib*.34;
  `,
  pleated:`
    float waist=smoothstep(.954,.958,y);
    float braid=ridgeAt(y-.575,.007)+ridgeAt(y-.592,.0036);
    c=mix(c,dye_band,waist);
    c=mix(c,dye_trim,min(1.,braid));
    #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      c*=vColor.rgb*.79;
    #else
      c*=.68;
    #endif
    welt=ridgeAt(y-.954,.003);
    piping=waist+.38*braid;
  `,
  indigo:`c=diffuseColor.rgb;
    float outseam=ridgeAt(frameCloth.z-.008,.008)*smoothstep(.047,.073,frameCloth.y);
    c=mix(c,dye_side,outseam*.64);
    c=mix(c,dye_stitch,outseam*.10*threadLine(y*172.,.18));
    piping=outseam*.63;`
}).map(([k,body])=>[k,'{'+box+body+end+'}']))
