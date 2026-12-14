varying vec2 st;
varying vec2 projected;
uniform vec2 clipPlane;
void main(){
  st=vec2(position.x*.5+.5,position.y/3.+.5);
  vec3 eyeLocal=inverse(modelViewMatrix)[3].xyz;
  projected=(position.xy+(position.xy-eyeLocal.xy)*clipPlane.x/max(.001,eyeLocal.z))*clipPlane.y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
