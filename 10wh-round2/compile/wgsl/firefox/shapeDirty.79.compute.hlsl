struct Genome {
    uint4 sig[3];
    uint4 dev;
    float radius;
    float beta;
    float force;
    float drag;
    float metab;
    float lifespan;
    float reproE;
    float share;
    float dGlint;
    float dHusk;
    float dFlesh;
    float mutRate;
    float hue;
    float sat;
    float lum;
    float size;
    float shape;
    float pulse;
    float roleHue;
    float advect;
    float swim;
    float align;
    float photo;
    uint col;
    uint parent;
    uint serial;
    float born;
    uint depth;
    float adhesion;
    float calcify;
    float topt;
    float tol;
    float4 beat;
    float4 tail;
};

struct View {
    float2 cam;
    float2 world;
    float2 res;
    float ppu;
    float pointSize;
    float pointGain;
    float lineGain;
    float linkR;
    float time;
    uint selId;
    float matterGain;
    uint focusOn;
    uint roleMask;
    uint stateMode;
    float mute;
    uint memberKind;
    uint memberN;
    uint detail;
    uint culled;
    float splat;
    float tightFrom;
    float level;
    uint flags;
    float interiorFrom;
    float tightSpan;
    float4 tide[4];
    float4 tidePh;
    float4 sun;
    float4 lamp;
    float4 crumble[4];
    float bond;
    uint jellyStamp;
    uint jellyCols;
    uint wraps;
    float4 needle;
    float simT;
    float shownLag;
    float anim;
    float simRec;
};

static const uint MAXK = 1024u;
static const uint FIRST_LIFE = 5u;
static const uint BOND_WALL = 0u;
static const uint BOND_HYPHA = 4u;
static const uint BOND_STALK = 5u;
static const uint BOND_BRIDGE = 1u;
static const uint BOND_PAD = 3u;
static const uint BOND_JELLY = 7u;
static const uint BOND_THREAD = 2u;
static const uint BOND_NET = 6u;
static const uint JELLY_SP_PIERCE = 4096u;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer genomes : register(t2);
RWByteAddressBuffer shapeList : register(u26);
RWByteAddressBuffer shapeArgs : register(u28);
RWByteAddressBuffer shapeBaked : register(u27);
RWByteAddressBuffer bondSpW : register(u34);

bool sheathOf(Genome g)
{
    bool local_1 = (bool)0;

    if ((g.photo > 0.55)) {
        local_1 = (g.tail.w >= 0.5);
    } else {
        local_1 = false;
    }
    bool _e11 = local_1;
    return _e11;
}

bool pierceOf(Genome g_1)
{
    bool local_2 = (bool)0;

    if ((g_1.photo <= 0.4)) {
        local_2 = (g_1.tail.w >= 0.5);
    } else {
        local_2 = false;
    }
    bool _e11 = local_2;
    return _e11;
}

uint pcgHash(uint v)
{
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

uint orderOf(uint info)
{
    return (info >> 30u);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

uint choosePlan(Genome g_2, uint role)
{
    bool local_3 = (bool)0;

    uint gene = naga_mod((naga_f2u32(g_2.shape) + (role * 5u)), 12u);
    const float _e14 = renderHash((g_2.serial ^ g_2.sig[0].x));
    if ((_e14 > 0.28)) {
        return gene;
    }
    if ((g_2.calcify > 0.55)) {
        return ((naga_mod(gene, 2u) == 0u) ? 4u : 7u);
    }
    if ((g_2.adhesion > 0.7)) {
        return ((naga_mod(gene, 2u) == 0u) ? 3u : 10u);
    }
    if ((g_2.advect < 0.18)) {
        local_3 = (g_2.swim < 0.25);
    } else {
        local_3 = false;
    }
    bool _e46 = local_3;
    if (_e46) {
        return 9u;
    }
    if ((g_2.photo > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 11u : 3u);
    }
    if ((g_2.dFlesh > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 2u : 1u);
    }
    if ((g_2.swim > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 6u : 5u);
    }
    return gene;
}

bool bondTail(uint k, uint info_1)
{
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;

    uint _e6 = asuint(genomes.Load(0+48+k*224));
    if ((_e6 < 2147483648u)) {
        float _e14 = asfloat(genomes.Load(176+k*224));
        local_4 = (_e14 > 0.15);
    } else {
        local_4 = false;
    }
    bool _e18 = local_4;
    if (_e18) {
        float _e25 = asfloat(genomes.Load(0+208+k*224));
        local_5 = (_e25 > 0.0);
    } else {
        local_5 = false;
    }
    bool _e29 = local_5;
    if (_e29) {
        const uint _e32 = orderOf(info_1);
        local_6 = (_e32 == 2u);
    } else {
        local_6 = false;
    }
    bool _e36 = local_6;
    return _e36;
}

typedef uint4 ret_Constructarray3_uint4_[3];
ret_Constructarray3_uint4_ Constructarray3_uint4_(uint4 arg0, uint4 arg1, uint4 arg2) {
    uint4 ret[3] = { arg0, arg1, arg2 };
    return ret;
}

Genome ConstructGenome(uint4 arg0[3], uint4 arg1, float arg2, float arg3, float arg4, float arg5, float arg6, float arg7, float arg8, float arg9, float arg10, float arg11, float arg12, float arg13, float arg14, float arg15, float arg16, float arg17, float arg18, float arg19, float arg20, float arg21, float arg22, float arg23, float arg24, uint arg25, uint arg26, uint arg27, float arg28, uint arg29, float arg30, float arg31, float arg32, float arg33, float4 arg34, float4 arg35) {
    Genome ret = (Genome)0;
    ret.sig = arg0;
    ret.dev = arg1;
    ret.radius = arg2;
    ret.beta = arg3;
    ret.force = arg4;
    ret.drag = arg5;
    ret.metab = arg6;
    ret.lifespan = arg7;
    ret.reproE = arg8;
    ret.share = arg9;
    ret.dGlint = arg10;
    ret.dHusk = arg11;
    ret.dFlesh = arg12;
    ret.mutRate = arg13;
    ret.hue = arg14;
    ret.sat = arg15;
    ret.lum = arg16;
    ret.size = arg17;
    ret.shape = arg18;
    ret.pulse = arg19;
    ret.roleHue = arg20;
    ret.advect = arg21;
    ret.swim = arg22;
    ret.align = arg23;
    ret.photo = arg24;
    ret.col = arg25;
    ret.parent = arg26;
    ret.serial = arg27;
    ret.born = arg28;
    ret.depth = arg29;
    ret.adhesion = arg30;
    ret.calcify = arg31;
    ret.topt = arg32;
    ret.tol = arg33;
    ret.beat = arg34;
    ret.tail = arg35;
    return ret;
}

uint bondKindOf(uint kp, uint kq, uint infoP, uint infoQ)
{
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    uint m = (uint)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    uint k_1 = (uint)0;

    float _e7 = asfloat(genomes.Load(176+kp*224));
    float _e11 = asfloat(genomes.Load(176+kq*224));
    float _e15 = view.tightFrom;
    float _e19 = view.tightSpan;
    float tight = ((min(_e7, _e11) - _e15) / _e19);
    if ((tight > 0.9)) {
        return BOND_WALL;
    }
    uint _e28 = asuint(genomes.Load(0+48+kp*224));
    if (!((_e28 >= 2147483648u))) {
        const bool _e34 = bondTail(kp, infoP);
        local_7 = _e34;
    } else {
        local_7 = true;
    }
    bool _e36 = local_7;
    if (!(_e36)) {
        const bool _e40 = bondTail(kq, infoQ);
        local_8 = _e40;
    } else {
        local_8 = true;
    }
    bool _e42 = local_8;
    if (_e42) {
        float _e49 = asfloat(genomes.Load(0+192+kp*224));
        return ((_e49 > 0.0) ? BOND_STALK : BOND_HYPHA);
    }
    m = ((tight > 0.25) ? 2u : 0u);
    Genome _e61 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(kp*224+0+0)), asuint(genomes.Load4(kp*224+0+16)), asuint(genomes.Load4(kp*224+0+32))), asuint(genomes.Load4(kp*224+48)), asfloat(genomes.Load(kp*224+64)), asfloat(genomes.Load(kp*224+68)), asfloat(genomes.Load(kp*224+72)), asfloat(genomes.Load(kp*224+76)), asfloat(genomes.Load(kp*224+80)), asfloat(genomes.Load(kp*224+84)), asfloat(genomes.Load(kp*224+88)), asfloat(genomes.Load(kp*224+92)), asfloat(genomes.Load(kp*224+96)), asfloat(genomes.Load(kp*224+100)), asfloat(genomes.Load(kp*224+104)), asfloat(genomes.Load(kp*224+108)), asfloat(genomes.Load(kp*224+112)), asfloat(genomes.Load(kp*224+116)), asfloat(genomes.Load(kp*224+120)), asfloat(genomes.Load(kp*224+124)), asfloat(genomes.Load(kp*224+128)), asfloat(genomes.Load(kp*224+132)), asfloat(genomes.Load(kp*224+136)), asfloat(genomes.Load(kp*224+140)), asfloat(genomes.Load(kp*224+144)), asfloat(genomes.Load(kp*224+148)), asfloat(genomes.Load(kp*224+152)), asuint(genomes.Load(kp*224+156)), asuint(genomes.Load(kp*224+160)), asuint(genomes.Load(kp*224+164)), asfloat(genomes.Load(kp*224+168)), asuint(genomes.Load(kp*224+172)), asfloat(genomes.Load(kp*224+176)), asfloat(genomes.Load(kp*224+180)), asfloat(genomes.Load(kp*224+184)), asfloat(genomes.Load(kp*224+188)), asfloat(genomes.Load4(kp*224+192)), asfloat(genomes.Load4(kp*224+208)));
    const uint _e63 = choosePlan(_e61, 0u);
    if (!((_e63 == 3u))) {
        local_9 = (_e63 == 5u);
    } else {
        local_9 = true;
    }
    bool _e72 = local_9;
    if (!(_e72)) {
        local_10 = (_e63 == 6u);
    } else {
        local_10 = true;
    }
    bool _e79 = local_10;
    if (_e79) {
        uint _e80 = m;
        m = (_e80 | 8u);
    }
    float _e86 = asfloat(genomes.Load(152+kp*224));
    bool producer = (_e86 > 0.55);
    Genome _e91 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(kp*224+0+0)), asuint(genomes.Load4(kp*224+0+16)), asuint(genomes.Load4(kp*224+0+32))), asuint(genomes.Load4(kp*224+48)), asfloat(genomes.Load(kp*224+64)), asfloat(genomes.Load(kp*224+68)), asfloat(genomes.Load(kp*224+72)), asfloat(genomes.Load(kp*224+76)), asfloat(genomes.Load(kp*224+80)), asfloat(genomes.Load(kp*224+84)), asfloat(genomes.Load(kp*224+88)), asfloat(genomes.Load(kp*224+92)), asfloat(genomes.Load(kp*224+96)), asfloat(genomes.Load(kp*224+100)), asfloat(genomes.Load(kp*224+104)), asfloat(genomes.Load(kp*224+108)), asfloat(genomes.Load(kp*224+112)), asfloat(genomes.Load(kp*224+116)), asfloat(genomes.Load(kp*224+120)), asfloat(genomes.Load(kp*224+124)), asfloat(genomes.Load(kp*224+128)), asfloat(genomes.Load(kp*224+132)), asfloat(genomes.Load(kp*224+136)), asfloat(genomes.Load(kp*224+140)), asfloat(genomes.Load(kp*224+144)), asfloat(genomes.Load(kp*224+148)), asfloat(genomes.Load(kp*224+152)), asuint(genomes.Load(kp*224+156)), asuint(genomes.Load(kp*224+160)), asuint(genomes.Load(kp*224+164)), asfloat(genomes.Load(kp*224+168)), asuint(genomes.Load(kp*224+172)), asfloat(genomes.Load(kp*224+176)), asfloat(genomes.Load(kp*224+180)), asfloat(genomes.Load(kp*224+184)), asfloat(genomes.Load(kp*224+188)), asfloat(genomes.Load4(kp*224+192)), asfloat(genomes.Load4(kp*224+208)));
    const bool _e92 = sheathOf(_e91);
    if (_e92) {
        return BOND_JELLY;
    }
    if ((tight <= 0.5)) {
        float _e99 = asfloat(genomes.Load(180+kp*224));
        if ((_e99 > 0.3)) {
            uint _e102 = m;
            m = (_e102 | 4u);
        }
        if (!(producer)) {
            uint _e106 = m;
            m = (_e106 | 64u);
        }
    }
    uint _e109 = m;
    if ((_e109 == 0u)) {
        return BOND_BRIDGE;
    }
    uint _e116 = asuint(genomes.Load(164+kp*224));
    const uint _e119 = pcgHash((_e116 ^ 1540483477u));
    uint _e120 = m;
    k_1 = naga_mod(_e119, countbits(_e120));
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e133 = k_1;
            k_1 = (_e133 - 1u);
        }
        loop_init = false;
        uint _e124 = k_1;
        if ((_e124 > 0u)) {
        } else {
            break;
        }
        {
            uint _e127 = m;
            uint _e128 = m;
            m = (_e127 & (_e128 - 1u));
        }
    }
    uint _e135 = m;
    return firstbitlow(_e135);
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

void bondKinds(uint k_2)
{
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;

    if (!((k_2 >= MAXK))) {
        local_11 = ((65568u + k_2) >= ((NagaBufferLengthRW(bondSpW) - 0) / 4));
    } else {
        local_11 = true;
    }
    bool _e12 = local_11;
    if (_e12) {
        return;
    }
    if (!((k_2 < FIRST_LIFE))) {
        local_12 = (k_2 >= ((NagaBufferLength(genomes) - 0) / 224));
    } else {
        local_12 = true;
    }
    bool _e22 = local_12;
    if (_e22) {
        bondSpW.Store((65568u + k_2)*4, asuint(255u));
        return;
    }
    Genome g_3 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_2*224+0+0)), asuint(genomes.Load4(k_2*224+0+16)), asuint(genomes.Load4(k_2*224+0+32))), asuint(genomes.Load4(k_2*224+48)), asfloat(genomes.Load(k_2*224+64)), asfloat(genomes.Load(k_2*224+68)), asfloat(genomes.Load(k_2*224+72)), asfloat(genomes.Load(k_2*224+76)), asfloat(genomes.Load(k_2*224+80)), asfloat(genomes.Load(k_2*224+84)), asfloat(genomes.Load(k_2*224+88)), asfloat(genomes.Load(k_2*224+92)), asfloat(genomes.Load(k_2*224+96)), asfloat(genomes.Load(k_2*224+100)), asfloat(genomes.Load(k_2*224+104)), asfloat(genomes.Load(k_2*224+108)), asfloat(genomes.Load(k_2*224+112)), asfloat(genomes.Load(k_2*224+116)), asfloat(genomes.Load(k_2*224+120)), asfloat(genomes.Load(k_2*224+124)), asfloat(genomes.Load(k_2*224+128)), asfloat(genomes.Load(k_2*224+132)), asfloat(genomes.Load(k_2*224+136)), asfloat(genomes.Load(k_2*224+140)), asfloat(genomes.Load(k_2*224+144)), asfloat(genomes.Load(k_2*224+148)), asfloat(genomes.Load(k_2*224+152)), asuint(genomes.Load(k_2*224+156)), asuint(genomes.Load(k_2*224+160)), asuint(genomes.Load(k_2*224+164)), asfloat(genomes.Load(k_2*224+168)), asuint(genomes.Load(k_2*224+172)), asfloat(genomes.Load(k_2*224+176)), asfloat(genomes.Load(k_2*224+180)), asfloat(genomes.Load(k_2*224+184)), asfloat(genomes.Load(k_2*224+188)), asfloat(genomes.Load4(k_2*224+192)), asfloat(genomes.Load4(k_2*224+208)));
    if ((g_3.dev.x < 2147483648u)) {
        local_13 = (g_3.adhesion > 0.15);
    } else {
        local_13 = false;
    }
    bool _e41 = local_13;
    if (_e41) {
        local_14 = (g_3.tail.x > 0.0);
    } else {
        local_14 = false;
    }
    bool tail = local_14;
    const uint _e56 = bondKindOf(k_2, k_2, 0u, 0u);
    const bool _e73 = pierceOf(g_3);
    bondSpW.Store((65568u + k_2)*4, asuint((((_e56 | (tail ? 256u : 0u)) | (((g_3.beat.x > 0.0) ? BOND_STALK : BOND_HYPHA) << 9u)) | (_e73 ? JELLY_SP_PIERCE : 0u))));
    return;
}

[numthreads(64, 1, 1)]
void shapeDirty(uint3 gid : SV_DispatchThreadID)
{
    bool local = (bool)0;

    uint k_3 = gid.x;
    if (!((k_3 >= ((NagaBufferLength(genomes) - 0) / 224)))) {
        local = (k_3 >= ((NagaBufferLengthRW(shapeBaked) - 0) / 4));
    } else {
        local = true;
    }
    bool _e12 = local;
    if (_e12) {
        return;
    }
    uint serial = asuint(genomes.Load(164+k_3*224));
    uint _e19 = asuint(shapeBaked.Load(k_3*4));
    if ((serial == _e19)) {
        return;
    }
    bondKinds(k_3);
    uint _e24; shapeArgs.InterlockedAdd(8, 1u, _e24);
    uint _e27; shapeList.InterlockedOr(0, 0, _e27);
    if ((_e24 < _e27)) {
        { uint dummy = 0; shapeList.InterlockedExchange((1u + _e24)*4, k_3, dummy); }
        shapeBaked.Store(k_3*4, asuint(serial));
        return;
    } else {
        uint _e38; shapeArgs.InterlockedAdd(8, -1u, _e38);
        return;
    }
}
