// Adapted from the local RuiC card player (MIT). Preserve the colour of both prints.

 precision highp float;
 varying vec2 st;
 uniform sampler2D bgA,fgA,bgB,fgB,txA,fx,reverseArt;
 uniform float layer,shift,foil,depth,finish,detail,shimmer;
 uniform vec2 eye,focus;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 vec3 spectrum(float phase){
   if(finish==1.)return mix(vec3(.61,.74,.84),vec3(1.),.5+.5*sin(phase*6.28));
   if(finish==2.)return mix(vec3(.93,.5,.18),vec3(1.,.93,.69),.5+.5*sin(phase*6.28));
   return .63+.35*cos(6.28318*(phase+vec3(.0,.33,.67)));
 }
 void main(){
   vec2 p=st,v=eye;
   float phase=dot(p,vec2(.83,.48))+dot(v,vec2(1.3,-.78))+layer*.025;
   float ripple=.019*sin(p.x*21.+p.y*10.+v.x*2.)+.012*cos(p.y*25.);
   float band=pow(.5+.5*cos(6.28318*(phase-.31+ripple)),10.);
   float intensity=finish==3.?0.:foil;
   vec3 film=spectrum(phase*2.1+ripple*2.+v.x*.41);
   float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y)*1.5);
   float cut=shift*1.56-.28-p.x-(p.y-.5)*.24;
   float ridges=sin((p.x+.07*p.y)*610.);
   float b=smoothstep(-.023,.023,cut+.012*ridges);
   float trace=exp(-abs(cut)*26.)*(.76+.24*ridges);
   vec2 uvB=(p-focus)*(1.-detail*.235)+focus;
   vec4 printColor;
   float line=0.;
   if(layer==0.){
     printColor=mix(texture2D(bgA,p),texture2D(bgB,uvB),b);
     // Directional occlusion behind the advancing relief.
     vec2 u=p+vec2(.009,.014);
     float sh=shift<.5?texture2D(fgA,u).a:texture2D(fgB,uvB+vec2(.009,.014)).a;
     printColor.rgb*=1.-.14*sh*min(depth,1.);
   }else if(layer==1.){
     // Never splice two different faces down the middle of a lenticular sweep.
     bool swap=shift>=.5;
     printColor=swap?texture2D(fgB,uvB):texture2D(fgA,p);
     vec2 uv=swap?uvB:p;
     vec2 d=vec2(.003,0.);
     float nearAlpha=swap?
       texture2D(fgB,uv+d).a+texture2D(fgB,uv-d).a+texture2D(fgB,uv+d.yx).a+texture2D(fgB,uv-d.yx).a:
       texture2D(fgA,uv+d).a+texture2D(fgA,uv-d).a+texture2D(fgA,uv+d.yx).a+texture2D(fgA,uv-d.yx).a;
     line=clamp(4.*printColor.a-nearAlpha,0.,1.);
   }else if(layer==2.){printColor=texture2D(fx,p);}
   else if(layer==3.){
     printColor=texture2D(txA,p);
     printColor.a*=.82+.18*smoothstep(0.,.20,abs(shift-.5));
   }else{printColor=texture2D(reverseArt,p);}

   if(printColor.a<.002)discard;
   vec3 col=printColor.rgb;
   float gain=intensity*(.68+smoothstep(.06,.54,length(v))*.94);
   if(layer==1.) gain*=.2+.57*smoothstep(.15,.47,length((p-vec2(.5,.62))*vec2(.85,1.3)));
   if(layer==2.||layer==3.)gain*=.18;
   if(layer==4.)gain*=smoothstep(.10,.40,p.y);
   float grain=hash(floor(p*vec2(380.,570.)));
   float glint=step(.979,grain)*pow(.5+.5*sin(grain*930.+v.x*18.-v.y*11.),12.);
   float groove=.5+.5*sin((p.x*.7+p.y*.32+ripple*.3)*875.);
   col+=gain*(film*(.085*groove*band+.24*band+glint*.52)+line*band*.26);
   if(layer==0.||layer==4.)col=mix(col,film*.62+.36,(1.-smoothstep(.001,.012,edge))*min(1.,intensity));
   if(finish!=3.&&layer<3.&&shift>0.&&shift<1.){
     float safe=layer==1. ? .17+.70*smoothstep(.14,.38,length(p-vec2(.5,.65))) : 1.;
     col+=trace*safe*(vec3(.28,.22,.16)+film*.16);
   }
   float edgeLight=pow(.5+.5*cos(shimmer*1.35+7.*p.x-4.*p.y),6.);
   if(finish!=3.)col+=spectrum(shimmer*.12+p.y*.68)*(.08+.32*edgeLight)*(1.-smoothstep(.001,.034,edge));
   gl_FragColor=vec4(clamp(col,0.,1.),printColor.a);
 }
