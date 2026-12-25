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

struct Sway {
    uint id;
    uint vel;
    uint bend;
    float time;
    uint squash;
    uint rate;
    uint face;
    float pack;
    uint look;
    float simT;
    uint fed;
    uint shift;
    uint ev;
    uint sleep;
    float2 anchor;
    uint rawVel;
    uint faceW;
    uint bend2_;
    uint pear;
    uint pearV;
    uint visOff;
    uint visVel;
    uint mealCol;
    uint actInfo;
    uint actTime;
    float2 actTarget;
    uint ease;
    int _end_pad_0;
};

struct Views {
    int4 first[2];
    uint4 count[2];
    uint4 grid;
};

static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint HUSK = 2u;
static const uint NONE = 4294967295u;
static const uint TOUCH_IDX = 134217727u;
static const uint TOUCH_N = 6u;
static const uint LIVE_BIT = 2147483648u;
static const uint LIVE_AT = 524289u;

ByteAddressBuffer parts : register(t2);
cbuffer views : register(b4) { Views views; }
ByteAddressBuffer cellStart : register(t5);
RWByteAddressBuffer touch : register(u6);
RWByteAddressBuffer sway : register(u8);
ByteAddressBuffer aux : register(t10);

int2 naga_mod(int2 lhs, int2 rhs) {
    int2 divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint2 cellRange(uint3 wg_1)
{
    uint v = wg_1.z;
    uint4 _e6 = views.count[v];
    if (any((wg_1.xy >= _e6.xy))) {
        return (0u).xx;
    }
    uint4 _e14 = views.grid;
    int2 g = int2(_e14.xy);
    int4 _e20 = views.first[v];
    int2 at = asint(asuint(_e20.xy) + asuint(int2(wg_1.xy)));
    if ((v == 1u)) {
        int4 _e30 = views.first[0];
        int4 _e36 = views.first[0];
        int2 o = asint(asuint(asint(asuint(at) - asuint(_e30.xy))) - asuint(asint(asuint(g) * asuint(naga_f2i32(floor((float2(asint(asuint(at) - asuint(_e36.xy))) / float2(g))))))));
        uint4 _e50 = views.count[0];
        if (all((uint2(o) < _e50.xy))) {
            return (0u).xx;
        }
    }
    int2 c_1 = naga_mod(asint(asuint(naga_mod(at, g)) + asuint(g)), g);
    uint _e64 = views.grid.x;
    uint cell = ((uint(c_1.y) * _e64) + uint(c_1.x));
    uint _e71 = asuint(cellStart.Load(cell*4));
    uint _e76 = asuint(cellStart.Load((cell + 1u)*4));
    return uint2(_e71, _e76);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint swaySlot2_(uint id, uint n)
{
    uint a_1 = naga_mod(id, n);
    uint b = naga_mod((((id ^ (id >> 16u)) * 73244475u) ^ 2654435769u), n);
    return ((b == a_1) ? naga_mod((a_1 + 1u), n) : b);
}

uint sortedAt(uint2 a)
{
    if (((a.y & LIVE_BIT) != 0u)) {
        uint _e9 = asuint(cellStart.Load(a.x*4));
        return (_e9 + (a.y & 2147483647u));
    }
    uint _e17 = asuint(cellStart.Load(a.x*4));
    uint _e23 = asuint(cellStart.Load((LIVE_AT + a.x)*4));
    return ((_e17 + _e23) + a.y);
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint keptSlot(uint id_1)
{
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;

    uint n_1 = ((NagaBufferLengthRW(sway) - 0) / 120);
    uint a_2 = naga_mod(id_1, n_1);
    uint _e8 = views.count[0].w;
    float last = asfloat(_e8);
    uint _e13 = asuint(sway.Load(0+a_2*120));
    if ((_e13 == id_1)) {
        float _e20 = asfloat(sway.Load(12+a_2*120));
        local_5 = (_e20 == last);
    } else {
        local_5 = false;
    }
    bool _e23 = local_5;
    if (_e23) {
        return a_2;
    }
    const uint _e24 = swaySlot2_(id_1, n_1);
    uint _e28 = asuint(sway.Load(0+_e24*120));
    if ((_e28 == id_1)) {
        float _e35 = asfloat(sway.Load(12+_e24*120));
        local_6 = (_e35 == last);
    } else {
        local_6 = false;
    }
    bool _e38 = local_6;
    if (_e38) {
        return _e24;
    }
    return NONE;
}

uint heldSlot(uint id_2)
{
    uint n_2 = ((NagaBufferLengthRW(sway) - 0) / 120);
    uint _e7 = asuint(sway.Load(0+naga_mod(id_2, n_2)*120));
    if ((_e7 == id_2)) {
        return naga_mod(id_2, n_2);
    }
    const uint _e10 = swaySlot2_(id_2, n_2);
    uint _e15 = asuint(sway.Load(0+_e10*120));
    return ((_e15 == id_2) ? _e10 : NONE);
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

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

[numthreads(64, 1, 1)]
void touchCarry(uint3 wg : SV_GroupID, uint l : SV_GroupIndex)
{
    uint i = (uint)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    uint c = (uint)0;

    const uint2 _e2 = cellRange(wg);
    i = (_e2.x + l);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e99 = i;
            i = (_e99 + 64u);
        }
        loop_init = false;
        uint _e6 = i;
        if ((_e6 < _e2.y)) {
        } else {
            break;
        }
        {
            uint _e10 = i;
            Particle q = ConstructParticle(asfloat(parts.Load2(_e10*40+0)), asfloat(parts.Load2(_e10*40+8)), asuint(parts.Load(_e10*40+16)), asfloat(parts.Load(_e10*40+20)), asfloat(parts.Load(_e10*40+24)), asuint(parts.Load(_e10*40+28)), asuint(parts.Load(_e10*40+32)), asuint(parts.Load(_e10*40+36)));
            if ((q.kind == HUSK)) {
                local = (q.age < 2.56);
            } else {
                local = false;
            }
            bool _e22 = local;
            if (!(_e22)) {
                if ((q.kind == SILT)) {
                    local_2 = ((q.info & 15u) == 3u);
                } else {
                    local_2 = false;
                }
                bool _e37 = local_2;
                if (_e37) {
                    local_3 = (q.age < 0.4);
                } else {
                    local_3 = false;
                }
                bool _e44 = local_3;
                local_1 = _e44;
            } else {
                local_1 = true;
            }
            bool ghost = local_1;
            if ((q.kind < FIRST_LIFE)) {
                local_4 = !(ghost);
            } else {
                local_4 = false;
            }
            bool _e54 = local_4;
            if (_e54) {
                continue;
            }
            const uint _e56 = keptSlot(q.id);
            const uint _e58 = heldSlot(q.id);
            uint slot = (ghost ? _e58 : _e56);
            if ((slot == NONE)) {
                continue;
            }
            c = 0u;
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    uint _e97 = c;
                    c = (_e97 + 1u);
                }
                loop_init_1 = false;
                uint _e64 = c;
                if ((_e64 < TOUCH_N)) {
                } else {
                    break;
                }
                {
                    uint _e70 = c;
                    uint t = asuint(touch.Load(((slot * TOUCH_N) + _e70)*4));
                    if ((t == NONE)) {
                        break;
                    }
                    uint j = (t & TOUCH_IDX);
                    uint _e81 = c;
                    uint2 _e87 = asuint(aux.Load2(j*8));
                    const uint _e88 = sortedAt(_e87);
                    touch.Store(((slot * TOUCH_N) + _e81)*4, asuint(((j < ((NagaBufferLength(aux) - 0) / 8)) ? (_e88 | (t & 4160749568u)) : NONE)));
                }
            }
        }
    }
    return;
}
