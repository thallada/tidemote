struct Particle {
    float2 pos;
    float2 vel;
    uint kind;
    float energy;
    float age;
    uint id;
    uint col;
    uint info;
};

struct LerpU {
    uint n;
    float alpha;
    float w;
    float h;
    uint nBack;
    float dt;
    uint p1_;
    uint p2_;
    float4 views[2];
};

cbuffer u : register(b0) { LerpU u; }
RWByteAddressBuffer parts : register(u1);
ByteAddressBuffer start : register(t2);
RWByteAddressBuffer endPos : register(u3);

Particle ConstructParticle(float2 arg0, float2 arg1, uint arg2, float arg3, float arg4, uint arg5, uint arg6, uint arg7) {
    Particle ret = (Particle)0;
    ret.pos = arg0;
    ret.vel = arg1;
    ret.kind = arg2;
    ret.energy = arg3;
    ret.age = arg4;
    ret.id = arg5;
    ret.col = arg6;
    ret.info = arg7;
    return ret;
}

[numthreads(256, 1, 1)]
void lerpApply(uint3 gid : SV_DispatchThreadID)
{
    bool seen = false;
    uint k = 0u;
    float2 o = (float2)0;
    bool local = (bool)0;
    float2 disp = (float2)0;
    float2 dv = (float2)0;
    bool local_1 = (bool)0;

    uint i = gid.x;
    uint _e4 = u.n;
    if ((i >= _e4)) {
        return;
    }
    float2 end = asfloat(parts.Load2(0+i*40));
    float _e12 = u.w;
    float _e15 = u.h;
    float2 world = float2(_e12, _e15);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e55 = k;
            k = (_e55 + 1u);
        }
        loop_init = false;
        uint _e21 = k;
        if ((_e21 < 2u)) {
        } else {
            break;
        }
        {
            uint _e26 = k;
            float4 _e28 = u.views[_e26];
            o = (end - _e28.xy);
            float2 _e32 = o;
            float2 _e33 = o;
            o = (_e32 - (world * round((_e33 / world))));
            bool _e38 = seen;
            if (!(_e38)) {
                float2 _e42 = o;
                uint _e46 = k;
                float4 _e48 = u.views[_e46];
                local = all((abs(_e42) <= _e48.zw));
            } else {
                local = true;
            }
            bool _e53 = local;
            seen = _e53;
        }
    }
    bool _e57 = seen;
    if (!(_e57)) {
        endPos.Store2(i*8, asuint((-1.0).xx));
        return;
    }
    endPos.Store2(i*8, asuint(end));
    Particle p = ConstructParticle(asfloat(parts.Load2(i*40+0)), asfloat(parts.Load2(i*40+8)), asuint(parts.Load(i*40+16)), asfloat(parts.Load(i*40+20)), asfloat(parts.Load(i*40+24)), asuint(parts.Load(i*40+28)), asuint(parts.Load(i*40+32)), asuint(parts.Load(i*40+36)));
    Particle q = ConstructParticle(asfloat(start.Load2(i*40+0)), asfloat(start.Load2(i*40+8)), asuint(start.Load(i*40+16)), asfloat(start.Load(i*40+20)), asfloat(start.Load(i*40+24)), asuint(start.Load(i*40+28)), asuint(start.Load(i*40+32)), asuint(start.Load(i*40+36)));
    if ((q.id != p.id)) {
        return;
    }
    disp = (p.pos - q.pos);
    float2 _e78 = disp;
    float2 _e79 = disp;
    disp = (_e78 - (world * round((_e79 / world))));
    float2 _e84 = disp;
    float2 _e85 = disp;
    float d2_ = dot(_e84, _e85);
    if ((d2_ > 0.25)) {
        return;
    }
    float a = u.alpha;
    float _e97 = u.dt;
    dv = ((q.vel - p.vel) * _e97);
    float2 _e100 = dv;
    float dvLen = length(_e100);
    float maxArc = (0.65 * sqrt(d2_));
    if ((dvLen > maxArc)) {
        local_1 = (dvLen > 1e-6);
    } else {
        local_1 = false;
    }
    bool _e111 = local_1;
    if (_e111) {
        float2 _e112 = dv;
        dv = (_e112 * (maxArc / dvLen));
    }
    float2 _e116 = disp;
    float2 _e119 = dv;
    float2 x = ((q.pos + (_e116 * a)) + (_e119 * ((0.5 * a) * (1.0 - a))));
    parts.Store2(0+i*40, asuint((x - (world * floor((x / world))))));
    return;
}
