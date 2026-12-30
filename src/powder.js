// Mirrors makeupStyles in vanity.js. All masks live on the symmetric
// face UV chart. They follow the lips and lids through expressions and LOD.
export const powderMasks=`
  uniform vec4 placement; // blush, upper lid, lower lid, lower spread
  float blushAt(vec2 p,float classic){
    float x=p.x;
    if(placement.x<.5)return classic;
    if(placement.x<1.5){
      // One uninterrupted soft band, with less pigment beside the nose.
      float bridge=patchAt(p,vec2(0.,1761.),vec2(23.,15.6));
      float sun=patchAt(p,vec2(82.,1766.-.11*(x-74.)),vec2(54.,22.));
      float haze=patchAt(p,vec2(34.,1767.),vec2(75.,13.));
      return min(1.,.82*sun+.68*bridge+.24*haze);
    }
    if(placement.x<2.5){
      float tip=patchAt(p,vec2(1.,1782.),vec2(16.2,10.3));
      return min(1.,.91*tip+.82*patchAt(p,vec2(87.,1777.),vec2(33.,25.)));
    }
    if(placement.x<3.5){
      float under=patchAt(p,vec2(81.,1748.-.12*(x-82.)),vec2(39.,16.));
      return .74*under+.43*patchAt(p,vec2(77.,1767.),vec2(28.,21.));
    }
    if(placement.x<4.5)
      return patchAt(p,vec2(118.,1756.-.53*(x-116.)),vec2(39.,16.7))+
        .13*patchAt(p,vec2(131.,1741.),vec2(29.,22.));
    if(placement.x<5.5)return 1.02*patchAt(p,vec2(84.,1783.),vec2(31.,25.));
    if(placement.x<6.5){
      float sweep=patchAt(p,vec2(94.,1766.-.27*(x-81.)),vec2(52.,27.2));
      float bridge=patchAt(p,vec2(12.,1762.+.24*x),vec2(58.,16.));
      float kiss=patchAt(p,vec2(1.,1782.),vec2(14.2,11.9));
      return min(1.,.94*sweep+.53*bridge+.42*kiss);
    }
    float cheek=patchAt(p,vec2(72.,1762.-.21*(x-67.)),vec2(33.4,20.1));
    float nose=patchAt(p,vec2(0.,1783.),vec2(13.7,9.9));
    return .86*cheek+.79*nose+.27*patchAt(p,vec2(40.,1767.),vec2(29.,15.));
  }
  float blushLight(vec2 p){
    if(placement.x<6.5)return 0.;
    float tip=patchAt(p,vec2(2.2,1777.9),vec2(5.4,2.9));
    float high=patchAt(p,vec2(67.,1755.-.27*(p.x-67.)),vec2(19.2,4.9));
    return 1.41*tip+.44*high+.34*patchAt(p,vec2(2.,1741.),vec2(5.6,9.5));
  }

  vec2 upperAt(vec2 p,float base,float above,float crease,float wing){
    float x=p.x;
    float satin=patchAt(p,vec2(69.,1706.),vec2(13.,7.));
    if(placement.y<.5)return vec2(base,0.);
    if(placement.y<1.5){
      float cloud=patchAt(p,vec2(77.,1704.+.005*(x-70.)*(x-70.)),vec2(39.,16.));
      return vec2(.85*cloud*above+.12*base,0.);
    }
    if(placement.y<2.5){
      float flare=patchAt(p,vec2(97.,1708.-.53*(x-94.)),vec2(19.,7.8));
      return vec2(min(1.,.59*base+.83*flare*above),.22*satin);
    }
    if(placement.y<3.5){
      float ring=patchAt(p,vec2(73.,1705.),vec2(31.,11.));
      return vec2((1.-.58*satin)*(.79*base+.21*ring*above),.88*satin);
    }
    float plume=patchAt(p,vec2(90.,1708.-.18*(x-90.)),vec2(32.,14.7));
    return vec2(clamp(.48*base+(.72*plume+.28*wing+.14*crease)*above,0.,1.),0.);
  }

  vec2 lowerAt(vec2 p,float arc,float below,float margin){
    float x=p.x;
    // The original size (35%) is exactly one. Widen away from the eye,
    // keeping the inner corner clean even with the largest brush.
    float scale=exp2(1.48*(placement.w-.35));
    float outer=smoothstep(38.,54.,x)*(1.-smoothstep(105.,123.,x))
                *smoothstep(margin+.2,margin+4.4,p.y);
    float tail=patchAt(p,vec2(94.,arc),vec2(16.,6.1*scale));
    float wash=patchAt(p,vec2(78.,arc+2.*scale),vec2(28.,6.2*scale));
    float rim=patchAt(p,vec2(75.,arc-.65),vec2(27.,2.25));
    float puff=patchAt(p,vec2(69.,arc+3.9),vec2(21.,3.15));
    float crease=patchAt(p,vec2(71.,arc+9.*scale),vec2(20.,2.4*scale));
    if(placement.z<.5)return vec2(clamp(.49*tail+.48*wash+.28*rim,0.,.92)*below,0.);
    if(placement.z<1.5){
      float shade=patchAt(p,vec2(78.,arc+5.1*scale),vec2(36.,11.6*scale));
      return vec2((.72*shade+.17*tail+.14*rim)*outer,.15*puff);
    }
    if(placement.z<2.5){
      float glint=patchAt(p,vec2(64.,arc+3.5),vec2(8.7,1.66));
      float point=patchAt(p,vec2(76.,arc+4.2),vec2(1.42,1.21));
      return vec2((.41*wash+.59*tail+.19*crease)*below,.38*puff+.46*glint+.75*point);
    }
    if(placement.z<3.5){
      float lift=patchAt(p,vec2(97.,1721.-.52*(x-95.)),vec2(16.,7.6*scale));
      return vec2(min(1.,.36*tail+.81*lift+.12*wash)*outer,0.);
    }
    if(placement.z<4.5)return vec2((.61*crease+.23*tail+.16*rim+.13*wash)*below,.54*puff);
    float curve=patchAt(p,vec2(75.,arc+1.6*scale),vec2(31.,2.98*scale));
    if(placement.z<5.5)return vec2((.74*curve+.18*rim+.14*tail)*below,.14*puff);
    if(placement.z<6.5){
      float milk=patchAt(p,vec2(70.,arc+4.7*scale),vec2(28.,7.25*scale));
      float satin=patchAt(p,vec2(67.,arc+3.8),vec2(13.8,2.5));
      float flake=patchAt(p,vec2(73.,arc+4.02),vec2(1.2,1.08));
      // Use UV positions rather than screen noise so the pearl stays on
      // the eyelid while the camera turns. Fade it below one pixel.
      float fleck=patchAt(p,vec2(65.7,arc+3.19),vec2(.58,.47));
      float pearl=patchAt(p,vec2(68.,arc+4.53),vec2(.79,.67));
      float soft=1.-smoothstep(.71,2.,fwidth(x));
      return vec2((.62*milk+.47*tail+.18*rim+.33*crease)*outer,
        .29*puff+.98*satin+soft*(1.28*flake+1.78*fleck+1.2*pearl));
    }
    float lower=patchAt(p,vec2(75.,arc+7.86*scale-.055*(x-74.)),vec2(21.8,1.93*scale));
    float almond=patchAt(p,vec2(94.,arc+1.45),vec2(13.,4.55*scale));
    float silk=patchAt(p,vec2(63.,arc+3.15),vec2(12.2,2.48));
    return vec2((.86*lower+.96*almond+.32*rim+.13*wash)*outer,.39*puff+.47*silk);
  }
`
