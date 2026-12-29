// Pattern coordinates stay in the cut cloth. Keep sleeve courses on their
// own axes so turning the arms cannot skew a stripe or a row of eyelets.
const stripes=`
  float around=atan(sleeveCoord.y,sleeveCoord.z+1.e-6);
  float ray=atan(x*.88,z-.024+1.e-6);
  float body=mix(ray*14.323945,x*87.,.87*(1.-smoothstep(.73,1.48,abs(ray))));
  // Filter across the wrap of atan using a continuous local phase.
  float side=around*4.933803;
  float seam=step(2.62,abs(around));
  float underside=atan(-sleeveCoord.y,-sleeveCoord.z+1.e-6)*4.933803+.5;
  float inset=smoothstep(.18,.78,sleeveCoord.w);
  float back=step(2.62,abs(ray));
  float rear=atan(-x*.88,.024-z+1.e-6)*14.323945;
  float stripe=mix(mix(threadLine(body,.084),threadLine(rear,.084),back),mix(threadLine(side,.083),threadLine(underside,.083),seam),inset);
  float doublet=mix(mix(threadLine(body+.173,.031),threadLine(rear+.173,.031),back),mix(threadLine(side+.173,.031),threadLine(underside+.173,.031),seam),inset);
  float wrist=sleeveCoord.x;
  float insetCuff=(1.-smoothstep(.048,.051,wrist))*inset;
  float across=threadLine(wrist*91.,.083);
  c=mix(c,dye_stitch,mix(.48*stripe+.24*doublet,.48*across,insetCuff));
  float stay=front*ridgeAt(ax-.0155,.0013);
  float cuff=ridgeAt(wrist-.05,.0017)*inset;
  float topstitch=rowOfStitching(wrist-.046,around*35.,.00081)*inset;
  c*=1.+.076*insetCuff-.16*cuff+.18*topstitch;
  float yoke=ridgeAt(y-1.383+.21*ax,.00185)*(1.-smoothstep(-.034,.012,z))*(1.-arm);
  c*=.98+.02*threadLine(uvCloth.y*106.,.24);
  welt=stay*.64+yoke+cuff;
  piping=.13*doublet+.15*stripe;
`
const leather=`
  float d=1.49-y;
  float gap=.039-.023*smoothstep(.075,.295,d)+.036*smoothstep(.294,.565,d);
  float delta=x-.028*smoothstep(.074,.296,d);
  float lining=(1.-smoothstep(gap-.003,gap+.003,abs(delta)))*smoothstep(.042,.079,z);
  float dart=ax-.114-.067*smoothstep(.94,1.43,y);
  float yoke=d-.139-.072*ax;
  float facing=ridgeAt(dart,.0036)+ridgeAt(yoke,.0035)*(1.-smoothstep(-.02,.016,z));
  float cuff=abs(rimGap.y-.057);
  float seam=max(facing*(1.-arm),ridgeAt(cuff,.0024));
  float thread=rowOfStitching(abs(dart)-.0052,y*219.,.00084)*(1.-arm);
  float breakLine=ridgeAt(y-.994,.0029)*(1.-arm);
  // The inside of a flexed hide compresses; stretched leather stays
  // smooth. Reuse the elbow pressure field instead of drawing ripples.
  float compressionGloss=clamp(abs(crease)*.68,0.,1.)*arm;
  float natural=(woven.a-.5)*.81+.39*lintLevel;
  float pebble=(.19-abs(natural))*(1.-smoothstep(.24,.79,length(fwidth(warpLine))));
  float wear=ridgeAt(abs(dart)-.0056,.0041)*(1.-arm)+.64*ridgeAt(cuff,.0048);
  c*=.938+.14*natural+.141*pebble+.14*wear-.075*compressionGloss;
  c=mix(c,dye_stitch,.32*thread);
  c=mix(c,dye_lining*.78,lining);
  welt=seam*.8+breakLine;
  piping=.72*ridgeAt(abs(dart)-.0034,.0028)*(1.-arm)+.41*thread;
  clothHeight+=.00028*natural+.00061*pebble-.00031*compressionGloss;
  protectedArea=max(.50,lining);
  glossy=.047-.344*lining-.105*compressionGloss+.113*pebble-.061*wear;
`
const washed=`
  float drop=1.49-y;
  float width=.029+.054*smoothstep(.047,.526,drop);
  float bib=(1.-smoothstep(width-.003,width+.001,ax))*smoothstep(.045,.078,z);
  float panel=ax-.15+.042*smoothstep(.19,.52,drop);
  float yoke=drop-.121+.22*ax;
  float seam=min(abs(panel),abs(yoke));
  float hem=abs(y-.994);
  float cuff=abs(rimGap.y-.053);
  float jacket=mix(min(seam,hem),cuff,arm);
  // Wash picks up the turned seam and its raised ridges first. Use
  // separate courses around the cuffs to avoid a painted-on white band.
  float warp=fineLine((warpLine.x+warpLine.y*.52)*8.,.166);
  float abrasion=1.-smoothstep(.002,.021,jacket);
  float phase=mix((x+y+z)*166.,atan(sleeveCoord.y,sleeveCoord.z+1.e-6)*11.141,arm);
  float pick=rowOfStitching(jacket-.004,phase,.00086);
  float twin=rowOfStitching(jacket-.008,phase+.5,.00073);
  float puckering=sin(phase*1.714+4.*lintLevel)*ridgeAt(jacket-.002,.006);
  float yarn=texture2D(textile,warpLine*vec2(.69,.076)).r-.5;
  float fade=.246+.34*lintLevel+.16*warp+.48*abrasion+.20*yarn+.086*puckering;
  c=mix(c*.663,c*1.28+.061,clamp(fade,0.,1.));
  c=mix(c,dye_stitch,pick*.66+abrasion*.054+twin*.48);
  clothHeight+=.00037*twin+.00045*puckering;
  c=mix(c,dye_lining*(.95-.24*smoothstep(width-.015,width,ax)),bib);
  protectedArea=bib;
  welt=ridgeAt(jacket,.0021)*(1.-bib);
  piping=pick*.55+.19*abrasion;
`
const crochet=`
  float sleeve=smoothstep(.15,.8,sleeveCoord.w);
  float torso=atan(x,z-.023+1.e-6)*15.91;
  float knitArm=atan(sleeveCoord.y,sleeveCoord.z+1.e-6)*6.3662;
  float down=mix(1.49-y,.278-sleeveCoord.x,sleeve);
  float row=down*109.;
  float course=sleeve>.5?knitArm:torso;
  float window=smoothstep(.51,.57,fract(down*8.4))*(1.-smoothstep(.91,.97,fract(down*8.4)));
  float rib=fineLine(course*2.,.18);
  float strand=fineLine(course+.16*sin(row*3.14159),.23);
  vec2 cell=fract(vec2(course,row))-.5;
  float hole=length(cell*vec2(1.63,1.035));
  float aa=min(.42,.54*fwidth(hole));
  float density=(1.-smoothstep(.11,.45,fwidth(course)));
  float eyelet=(1.-smoothstep(.22-aa,.32+aa,hole))*density;
  float comb=window*smoothstep(.079,.17,down);
  float gap=comb*(eyelet*.484+.048);
  float floatYarn=fineLine(row+.167*sin(6.28318*course),.132);
  float edge=comb*(1.-smoothstep(.033,.105,abs(hole-.356)))*density;
  float line=ridgeAt(fract(down*8.4)-.461,.029);
  float hr=1.-smoothstep(.976,.981,y);
  c=mix(c,dye_accent,.13*strand+.33*line+.23*hr);
  c*=1.014-.049*rib-.044*strand-gap+.075*edge+.046*floatYarn*comb;
  welt=.38*line+gap;
  piping=.18*strand+.11*rib;
  clothHeight+=.00072*line-.00117*gap+.00027*edge;
`

// Fine knit and a doubled-over neckline on the one-shoulder piece.
const eclipse=`
  float band=1.-smoothstep(.034,.037,rimGap.x);
  float cuff=1.-smoothstep(.048,.051,rimGap.y);
  float armBlend=smoothstep(.32,.71,sleeveCoord.w);
  // Work in the two pattern pieces. A rib wraps the fitted sleeve and
  // keeps the same gauge when the upper arm rolls.
  float torso=atan(x*.73,z-.021+1.e-6);
  float turn=atan(sleeveCoord.y,sleeveCoord.z+1.e-6);
  float bodyRow=(torso+.075*sin(2.*torso))*(152./6.2831853);
  float armRow=turn*(52./6.2831853);
  float rib=mix(fineLine(bodyRow,.165),fineLine(armRow,.165),armBlend);
  float lightRib=mix(fineLine(bodyRow-.21,.115),fineLine(armRow-.21,.115),armBlend);
  float turnback=band*fineLine(rimGap.x*312.,.165)+cuff*fineLine(2.*armRow,.166);
  float edge=ridgeAt(rimGap.x-.034,.0022);
  float overlap=front*ridgeAt(x-.065+.024*smoothstep(1.,1.29,y),.003);
  float bottom=ridgeAt(y-.991,.0024)*(1.-arm);
  c=mix(c,dye_trim,.33*band+.52*cuff);
  c*=.954-.137*rib+.087*lightRib-.17*edge-.23*overlap+.083*turnback;
  clothHeight+=.00036*(lightRib-rib)+.00027*turnback-.00044*edge;
  welt=edge+.54*ridgeAt(rimGap.y-.05,.002)+.6*bottom;
  piping=.075*lightRib+.32*band+.071*turnback;
`
const tweed=`
  vec2 grain=uvCloth*156.;
  float warp=fineLine(grain.x,.167);
  float weft=fineLine(grain.y,.192);
  float loop=smoothstep(.58,.77,spun.a+.32*(woven.r-.5));
  float knot=.193*loop*(.57+.43*warp)+.047*weft*warp;
  float fleck=smoothstep(.574,.794,woven.a)*smoothstep(.511,.72,woven.r);
  float neck=1.-smoothstep(.014,.016,rimGap.x);
  float hem=(1.-smoothstep(.975,.979,y))*(1.-arm);
  float cuff=1.-smoothstep(.019,.022,rimGap.y);
  float binding=max(hem,max(neck,cuff));
  float chain=threadLine((x+.63*y+.48*z)*197.,.26);
  c=mix(c,dye_stitch,knot+.093*fleck);
  c+=dye_metal*.0068*fleck;
  c=mix(c,dye_trim*(.92+.16*chain),binding*.81);
  welt=ridgeAt(rimGap.x-.015,.002)+ridgeAt(rimGap.y-.021,.002)
       +(1.-arm)*ridgeAt(y-.978,.002);
  piping=.128*loop+.032*warp+.04*weft+binding*(.52+.082*chain);
  protectedArea=max(protectedArea,.61*binding);
`
const champagne=`
  float yoke=y-1.253-.057*ax;
  float shoulder=smoothstep(-.0015,.002,yoke);
  float armhole=.152-.048*smoothstep(1.17,1.38,y);
  float sleeve=max(arm,smoothstep(armhole-.003,armhole+.004,ax)*smoothstep(1.173,1.29,y));
  float voile=max(sleeve,shoulder);
  float gather=fineLine((ax-.174*(y-1.258))*58.,.067)*shoulder*(1.-sleeve);
  // Soft tucks grow out of the buttoned wrist, then dissolve along
  // the balloon sleeve. Integer frequencies meet on its inside seam.
  float phi=atan(sleeveCoord.y,sleeveCoord.z+1.e-6);
  float flounce=arm*smoothstep(.043,.061,rimGap.y)*(1.-smoothstep(.06,.136,rimGap.y));
  float fan=phi*13.+.45*sin(phi*3.+17.*rimGap.y);
  float puff=(cos(fan)+.20*cos(2.*fan))*(1.-smoothstep(.83,2.58,fwidth(fan)));
  clothHeight+=flounce*.00131*puff;
  float seam=ridgeAt(yoke,.003)*(1.-sleeve);
  float princessSeam=ax-.081+.018*smoothstep(1.21,1.34,y);
  float dart=(1.-voile)*front*ridgeAt(princessSeam,.0019);
  float cuff=1.-smoothstep(.046,.048,rimGap.y);
  float channel=ridgeAt(rimGap.y-.046,.0019);
  float button=arm*smoothstep(.30,.85,sleeveCoord.y/max(length(sleeveCoord.yz),1.e-6))*
    ridgeAt(rimGap.y-.024,.005)*ridgeAt(sleeveCoord.z,.006);
  c=mix(c,dye_sleeves,voile);
  c=mix(c,dye_trim,max(cuff,1.-smoothstep(.012,.016,rimGap.x)));
  c*=.923-.162*gather-.115*dart-.14*seam+.081*puff*flounce-.061*cuff;
  c=mix(c,dye_metal,button);
  welt=.62*seam+.53*channel+.39*dart;
  piping=.20*gather+.21*dart;
  metal=button;
  glossy=.132-.09*voile+.074*cuff;
`
const cherry=`
  // Keep the checks close to square on the chest and on the puffed sleeve.
  float turn=atan(sleeveCoord.y,sleeveCoord.z+1.e-6);
  // An elliptical section is denser at the flanks. Integrate its first
  // harmonic to space checks by arc length, including the side seam.
  float theta=atan(x*.73,z-.021+1.e-6);
  float circumference=(theta+.078*sin(2.*theta))*(82./6.2831853);
  float torsoWarp=fineLine(circumference,.209);
  float sleeveWarp=fineLine(turn*(46./6.2831853),.209);
  float fittedArm=smoothstep(.34,.58,sleeveCoord.w);
  float warp=mix(torsoWarp,sleeveWarp,fittedArm);
  float weft=mix(fineLine(y*101.,.209),fineLine(sleeveCoord.x*101.,.209),fittedArm);
  float checked=.122*(warp+weft)+.272*warp*weft;
  c=mix(c,dye_accent,checked);
  float ribbon=max(1.-smoothstep(.004,.007,rimGap.x),1.-smoothstep(.005,.008,rimGap.y));
  float ruffle=mix(fineLine(theta*20.054,.29),fineLine(turn*10.8225,.29),fittedArm);
  float smock=smoothstep(1.214,1.282,y)*front*threadLine((x-y*.086)*39.,.14);
  float bust=y-1.14-1.32*(ax-.071)*(ax-.071);
  float join=ridgeAt(bust,.0029)*front;
  c*=.89-.117*smock-.145*join;
  c=mix(c,dye_trim,ribbon*(.73+.19*ruffle));
  welt=.75*join+.43*ridgeAt(ax-.012,.002)*front;
  piping=.56*smock+.17*ruffle*ribbon;
`
const nuit=`
  float side=x-.073+.011*smoothstep(.666,.927,y);
  float edge=abs(y-.772-.48*x);
  float turn=front*(1.-smoothstep(.002,.008,side))*smoothstep(.0,.008,y-.772-.48*x);
  float fold=ridgeAt(edge,.004)*front*(1.-smoothstep(.021,.056,x));
  c=mix(c,dye_trim,turn);
  c*=.82+.15*threadLine(uvCloth.x*115.,.17)-.23*fold;
  welt=fold+front*ridgeAt(side,.0024);
  piping=.56*ridgeAt(edge-.006,.0042)*front;
`
const academy=`
  float angle=atan(x,z-.024+1.e-6);
  float pin=threadLine(angle*15.278,.074);
  float boxPin=threadLine(angle*15.278+.184,.037);
  float crossPin=threadLine(y*83.,.054);
  float waistband=smoothstep(.93,.933,y);
  c=mix(c,dye_stitch,.37*pin+.14*boxPin+.14*crossPin);
  c=mix(c,dye_band*.76,waistband);
  welt=ridgeAt(y-.932,.002);
  piping=.13*pin+.31*waistband;
`
const satinSkirt=`
  float waistband=smoothstep(.924,.927,y);
  float shine=threadLine(uvCloth.x*144.,.058);
  float fall=ridgeAt(y-.389,.0025);
  c*=1.-.053*shine-.10*fall;
  c=mix(c,dye_band,waistband);
  welt=.35*fall+.56*ridgeAt(y-.925,.0021);
  glossy=.112;
`
export const seoulFinish={
  rider:leather,denimZip:washed,friday:stripes,crochet,eclipse,tweed,champagne,cherry,
  nuit,box:academy,satin:satinSkirt
}
