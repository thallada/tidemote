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

struct PickU {
    float2 center_;
    float radius;
    uint selId;
    uint maxOut;
    uint count;
    float2 world;
    uint kindFilter;
    uint p0_;
    uint p1_;
    uint p2_;
};

struct PickEntry {
    Particle particle;
    uint2 partners;
};

static const uint FIRST_LIFE = 5u;
static const uint NONE = 4294967295u;

cbuffer pu : register(b0) { PickU pu; }
ByteAddressBuffer parts : register(t1);
RWByteAddressBuffer pout : register(u2);
ByteAddressBuffer intent : register(t3);

PickEntry ConstructPickEntry(Particle arg0, uint2 arg1) {
    PickEntry ret = (PickEntry)0;
    ret.particle = arg0;
    ret.partners = arg1;
    return ret;
}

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
void pickMain(uint3 gid : SV_DispatchThreadID)
{
    float2 d = (float2)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    uint2 partners = (4294967295u).xx;
    uint b = 0u;

    uint i = gid.x;
    uint _e4 = pu.count;
    if ((i >= _e4)) {
        return;
    }
    Particle p = ConstructParticle(asfloat(parts.Load2(i*40+0)), asfloat(parts.Load2(i*40+8)), asuint(parts.Load(i*40+16)), asfloat(parts.Load(i*40+20)), asfloat(parts.Load(i*40+24)), asuint(parts.Load(i*40+28)), asuint(parts.Load(i*40+32)), asuint(parts.Load(i*40+36)));
    uint _e12 = pu.selId;
    if ((p.id == _e12)) {
        {
            Particle _value3 = p;
            pout.Store2(16+0, asuint(_value3.pos));
            pout.Store2(16+8, asuint(_value3.vel));
            pout.Store(16+16, asuint(_value3.kind));
            pout.Store(16+20, asuint(_value3.energy));
            pout.Store(16+24, asuint(_value3.age));
            pout.Store(16+28, asuint(_value3.id));
            pout.Store(16+32, asuint(_value3.col));
            pout.Store(16+36, asuint(_value3.info));
        }
        pout.Store(4, asuint(1u));
    }
    float2 _e22 = pu.center_;
    d = (p.pos - _e22);
    float2 _e25 = d;
    float2 _e28 = pu.world;
    float2 _e29 = d;
    float2 _e32 = pu.world;
    d = (_e25 - (_e28 * round((_e29 / _e32))));
    float2 _e37 = d;
    float2 _e38 = d;
    float _e42 = pu.radius;
    float _e45 = pu.radius;
    if ((dot(_e37, _e38) < (_e42 * _e45))) {
        uint _e52 = pu.kindFilter;
        if (!((_e52 == NONE))) {
            uint _e61 = pu.kindFilter;
            local_1 = (p.kind == _e61);
        } else {
            local_1 = true;
        }
        bool _e64 = local_1;
        local = _e64;
    } else {
        local = false;
    }
    bool _e66 = local;
    if (_e66) {
        uint _e70; pout.InterlockedAdd(0, 1u, _e70);
        uint _e73 = pu.maxOut;
        if ((_e70 < _e73)) {
            if ((p.kind >= FIRST_LIFE)) {
                uint2 loop_bound = uint2(4294967295u, 4294967295u);
                bool loop_init = true;
                while(true) {
                    if (all(loop_bound == uint2(0u, 0u))) { break; }
                    loop_bound -= uint2(loop_bound.y == 0u, 1u);
                    if (!loop_init) {
                        uint _e107 = b;
                        b = (_e107 + 1u);
                    }
                    loop_init = false;
                    uint _e83 = b;
                    if ((_e83 < 2u)) {
                    } else {
                        break;
                    }
                    {
                        uint _e88 = b;
                        uint j = asuint(intent.Load((_e88 + 2u)*4+i*16));
                        uint _e95 = pu.count;
                        if ((j < _e95)) {
                            Particle partner = ConstructParticle(asfloat(parts.Load2(j*40+0)), asfloat(parts.Load2(j*40+8)), asuint(parts.Load(j*40+16)), asfloat(parts.Load(j*40+20)), asfloat(parts.Load(j*40+24)), asuint(parts.Load(j*40+28)), asuint(parts.Load(j*40+32)), asuint(parts.Load(j*40+36)));
                            if ((partner.kind == p.kind)) {
                                uint _e103 = b;
                                partners[min(uint(_e103), 1u)] = partner.id;
                            }
                        }
                    }
                }
            }
            uint2 _e112 = partners;
            {
                PickEntry _value4 = ConstructPickEntry(p, _e112);
                {
                    Particle _value5 = _value4.particle;
                    pout.Store2(_e70*48+56+0+0, asuint(_value5.pos));
                    pout.Store2(_e70*48+56+0+8, asuint(_value5.vel));
                    pout.Store(_e70*48+56+0+16, asuint(_value5.kind));
                    pout.Store(_e70*48+56+0+20, asuint(_value5.energy));
                    pout.Store(_e70*48+56+0+24, asuint(_value5.age));
                    pout.Store(_e70*48+56+0+28, asuint(_value5.id));
                    pout.Store(_e70*48+56+0+32, asuint(_value5.col));
                    pout.Store(_e70*48+56+0+36, asuint(_value5.info));
                }
                pout.Store2(_e70*48+56+40, asuint(_value4.partners));
            }
            return;
        } else {
            return;
        }
    } else {
        return;
    }
}
