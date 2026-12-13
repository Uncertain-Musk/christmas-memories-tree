
 varying vec2 st;
 void main(){st=vec2(position.x*.5+.5,position.y/3.+.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
