import {reliefMap} from './relief.js'

// Pores and lip lines are filtered in UV space. The larger relief is also
// applied to the subdivided mesh at portrait scale, so the shader gradually
// hands the broad curvature over to geometry when the camera approaches.
export function bindSurface(material,asset){
  const d=material.userData
  d.relief??={value:null}
  d.relief.value=reliefMap(asset)
  d.nearLevel??={value:0}
  d.meshRelief??={value:0}
}
export function skinShader(shader,material){
  const d=material.userData
  shader.uniforms.nearLevel=d.nearLevel
  shader.uniforms.meshRelief=d.meshRelief
  shader.uniforms.reliefMap=d.relief
  shader.uniforms.complexion={value:d.finish}
  shader.uniforms.whiskerInk={value:d.whiskerInk}
  shader.fragmentShader='uniform sampler2D reliefMap; uniform float nearLevel,meshRelief; uniform vec4 complexion,whiskerInk;\n'+shader.fragmentShader
}

export const microSurface=male=>String.raw`
  vec2 localUv=(px.yx-vec2(898.4,1610.))/320.;
  vec4 sampleField=texture2D(reliefMap,localUv);
  float satinSkin=complexion.x, worn=complexion.y;
  float skinPower=complexion.z;
  float sideVeil=1.-smoothstep(144.,156.,x);
  float area=sideVeil*smoothstep(1611.,1621.,y)*(1.-smoothstep(1916.,1929.,y));
  float relief=(sampleField.r-.502)*1.333*area;
  float striae=sampleField.b*area*(1.-.49*line);
  float wear=clamp(sampleField.a-.255,-.24,.745)*area;
  float skinFilter=1.-smoothstep(.61,3.06,length(fwidth(px)));
  float grain=pigment(px*2.5)*skinFilter+.28*pigment(px*.63);
  // The tangent bake carries the relief. Retain colour variation but
  // avoid resolving the same pore again as a dark freckle in albedo.
  float pores=(sampleField.g-.5)*(1.-step(.5,finishLevel)*(.38-.12*worn));
  float pore=(1.12*pores*area+.083*grain)*skinFilter;
  float micro=skinPower*(1.05-.32*satinSkin+.43*worn);
  float detail=skinFilter;
  // Broadly scattered light on fair skin. The weathered cut keeps its grain
  // and shows more variation around the outer lids and nasolabial grooves.
  float bare=clamp(1.-lipstick-.63*socket-.48*flush,0.,1.);
  float sunspot=(pigment(px*.127)*.042+pigment(px*.25)*.021)*detail*skinPower;
  vec3 grace=vec3(1.043,1.123,1.178);
  col*=mix(vec3(1.),grace,satinSkin*(.42+.58*bare));
  col+=vec3(.014,.011,.01)*satinSkin*bare*min(1.,natural*3.1);
  col*=mix(vec3(1.),vec3(.916,.835,.809)+sunspot,worn*(.4+.6*bare));
  // Reserve the strongest weathering for the outer orbit and
  // forehead. Dry lines are shallower toward the mouth and lower lids.
  float crows=patchAt(p,vec2(103.,1718.),vec2(20.,15.));
  float browPlane=patchAt(p,vec2(9.,1634.),vec2(81.,29.));
  float creasing=(.69*crows+.48*browPlane)*worn;
  float ageing=wear*(.144+.244*worn+.72*creasing);
  col*=1.+micro*detail*(pore*.366-ageing*bare);
  // Subtle colour breakup over the sun-facing bridge and upper cheek.
  // Modulate by the existing texture slider and take it out in minification.
  float sunMask=area*patchAt(p,vec2(48.,1760.),vec2(81.,27.))*(1.-.83*socket);
  float flushGrain=sunMask*skinPower*detail*(pigment(px*.084)+.37*pigment(px*.207));
  float freckles=smoothstep(.081,.349,wear)*sunMask*detail*(.77+.23*worn);
  col*=1.+vec3(.083,.022,-.022)*flushGrain-vec3(.155,.236,.272)*micro*freckles;
  // Subtle haemoglobin variation, broader than the pore field. Keep
  // cosmetics independent of pore density and respect the bare skin tone.
  float wingTint=patchAt(p,vec2(27.,1786.),vec2(17.,16.));
  float complexionCloud=pigment(px*.038)+.49*pigment(px*.093);
  float capillary=(.41+.54*complexionCloud)*(.45*sunMask+.56*wingTint);
  col*=1.+vec3(.119,-.056,-.074)*capillary*skinPower*bare;
  // Cavity shade is subpixel-filtered separately from the wider colour.
  col*=1.-.13*micro*area*skinFilter*smoothstep(.106,.33,-pores);
  col*=1.-striae*(.039+.064*skinPower)*detail;
  // As the eyelid unfolds, the crease loses its occlusion. The UV stays
  // attached to the same moving skin even during a one-sided blink.
  float blink=smoothstep(.12,.94,scalpPoint.x>0.?lidBlink.x:lidBlink.y);
  float unfold=blink*patchAt(p,vec2(70.,1700.),vec2(39.,13.));
  relief*=1.-.85*unfold;
  float infold=max(0.,-relief);
  col*=1.-.59*infold;
  col+=max(0.,relief)*vec3(.042,.032,.028);
  float eyelid=smoothstep(46.,56.,x)*(1.-smoothstep(85.,95.,x));
  float tx=clamp((x-69.)/22.,-1.53,1.53);
  float border=1708.+6.08*tx*tx-1.92*tx;
  float lashShade=eyelid*exp(-pow(abs(y-border)/2.07,2.));
  float marginShade=eyelid*exp(-pow(abs(y-1727.45+7.76*tx*tx+2.12*tx)/1.65,2.));
  float water=eyelid*exp(-pow(abs(y-1725.43+7.51*tx*tx+1.78*tx)/1.13,2.));
  col*=1.-(.51+.26*shadowTint.a)*lashShade-.184*marginShade;
  col+=vec3(.049,.028,.018)*unfold*(1.-lashShade);
  col+=vec3(.058,.021,.016)*water;
  // Volume under the mobile lower lid, fading before the tear duct.
  float surfaceRoll=patchAt(p,vec2(70.,1732.4-7.61*tx*tx-1.42*tx),vec2(20.,3.86));
  float valley=patchAt(p,vec2(72.,1738.1-7.32*tx*tx-1.14*tx),vec2(19.2,5.37));
  float tearDuct=patchAt(p,vec2(50.,1718.4),vec2(5.,2.61));
  float outerKohl=patchAt(p,vec2(88.,1711.72-.41*(x-88.)),vec2(8.,2.19));
  // Centre the soft shadow on the sculpted fold. Narrow the inner
  // corner and smooth its edge when the line is smaller than a pixel.
  float foldDist=y-(${male?'1698.65+8.31*tx*tx-2.62*tx':'1699.8+7.90*tx*tx-2.40*tx'});
  float arcEnds=smoothstep(46.,60.,x)*(1.-smoothstep(82.,99.,x));
  float creaseWidth=min(3.,.36*fwidth(foldDist));
  float creaseVar=${male?'1.91':'2.73'}+creaseWidth*creaseWidth;
  float softCrease=arcEnds*(1.-.94*blink)*exp(-foldDist*foldDist/creaseVar)
    *inversesqrt(1.+.40*creaseWidth*creaseWidth);
  float foldEdge=arcEnds*(1.-.9*blink)*exp(-pow(abs(foldDist-3.06)/2.14,2.));
  col+=vec3(.052,.036,.028)*surfaceRoll+vec3(.084,.011,.009)*tearDuct;
  col*=1.-${male?'.016':'.051'}*valley-.36*outerKohl-${male?'.56':'.324'}*softCrease;
  col+=vec3(.042,.026,.017)*foldEdge;
  ${male?`
  col+=vec3(.028,.023,.022)*surfaceRoll+.033*underLid*col;
  float rootsAtLid=patchAt(p,vec2(70.,1728.35-7.62*tx*tx-1.5*tx),vec2(21.6,.84));
  col*=1.-.257*rootsAtLid;`:''}
  // The wet margin fades naturally where the lower lid rolls out.
  float mobile=patchAt(p,vec2(69.,1727.-6.8*tx*tx-1.9*tx),vec2(24.1,3.7));
  col*=1.-mobile*${male?'.253':'.354'};
  col*=1.-.27*patchAt(p,vec2(50.,1718.2),vec2(7.,5.6));
  col+=vec3(.036,.006,.005)*mobile;
  float wetRim=patchAt(p,vec2(70.,1726.75-7.09*tx*tx-1.07*tx),vec2(22.67,1.24));
  col=mix(col,vec3(.318,.104,.09),wetRim*(1.-.67*blink)*${male?'.39':'.481'});
  // Restrict the catchlight to the damp ledge inside the lower lashes.
  float wetLine=patchAt(p,vec2(69.,1727.15-7.28*tx*tx-1.32*tx),vec2(17.4,.407));
  float ledge=patchAt(p,vec2(70.,1729.8-7.7*tx*tx-1.42*tx),vec2(23.,2.77));
  float glint=(1.-blink)*wetLine*(.35+smoothstep(-.22,.37,pigment(px*.42)))*(.16+.84*nearLevel);
  col*=1.-.199*patchAt(p,vec2(70.,1727.05-7.82*tx*tx-1.51*tx),vec2(22.8,1.47));
  // Gloss breaks up into little bright flecks along the convex lower lip.
  float gloss=patchAt(p,vec2(6.,1881.3-.006*x*x),vec2(18.2,4.86))*lipstick;
  float shine=(.41+.84*clamp(pigment(px*vec2(1.42,3.1))+.42,0.,1.))*(1.-striae);
  float topRidge=lipstick*(1.-smoothstep(1840.,1849.,y));
  float cupid=patchAt(p,vec2(8.,1835.-.08*x),vec2(9.,2.8));
  col+=vec3(.051,.033,.022)*cupid;
  float reliefMM=relief*(.73-.54*meshRelief+.144*meshRelief*smoothstep(1723.,1731.,y)*(1.-smoothstep(1741.,1748.,y)))+(.097*micro*pore-.108*ageing*worn*skinPower-.028*striae)*detail;
`

// Vary the width of the actual light response. These broad zones are
// independent of the colour chosen for blush, lipstick and shadow.
export const dermalRoughness=String.raw`
  float forehead=patchAt(p,vec2(14.,1645.),vec2(53.,29.));
  float tZone=max(forehead*.65,patchAt(p,vec2(2.,1756.),vec2(16.,45.)));
  float apical=patchAt(p,vec2(87.,1756.-.34*(x-82.)),vec2(46.,17.));
  float oil=(.054*tZone+.048*nose+.039*apical+.019*plane)
      *clamp(1.+.23*complexionCloud*skinPower,.76,1.26);
  float dryness=.054*worn-.032*satinSkin+.020*jaw+.025*cheek;
  float surfaceRough=.155*micro*pore+.13*micro*abs(pore)+.030*wear*skinPower;
  float makeupRough=(.052+.076*lipTint.a)*lipstick-.102*striae-.188*tucked;
  roughnessFactor=clamp(roughnessFactor+dryness+surfaceRough-oil-makeupRough,.37,.84);
`

export const dermalNormal=String.raw`
  // The tangent basis comes from the deformed surface, including the moving
  // eyelid and smile. A rolled head should never drag its pores across glass.
  vec3 dpdu=dFdx(-vViewPosition),dpdv=dFdy(-vViewPosition);
  vec3 ds=cross(dpdv,normal),dt=cross(normal,dpdu);
  float det=dot(dpdu,ds);
  vec3 slope=(dFdx(reliefMM)*ds+dFdy(reliefMM)*dt)*sign(det)*.001;
  float denom=max(1.e-12,abs(det));
  normal=normalize(normal-slope/(denom+1.48*length(slope)));
`
