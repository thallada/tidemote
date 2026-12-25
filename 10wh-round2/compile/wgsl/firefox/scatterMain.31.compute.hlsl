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

struct Hand {
    float4 lamp;
    float4 stage;
    float4 rod;
    float4 cut;
    float4 more;
    uint4 ids;
    float4 suck;
    float4 needle;
    float4 wake;
    float4 eddies[20];
};

struct Sim {
    float2 world;
    uint2 grid;
    uint count;
    uint frame;
    float dt;
    float time;
    float season;
    float abio;
    uint seed;
    float maxSpeed;
    uint seedKinds;
    float pSilt;
    float wph0_;
    float pHusk;
    float ambient;
    float wph1_;
    float wph2_;
    float wph3_;
    float4 waves[4];
    float4 tide[4];
    float4 tidePh;
    float4 rock;
    uint tick;
    uint ticks;
    float tbg;
    uint maxScan;
    float4 pond;
    float4 weather;
    float4 duck;
    float4 duckB;
    float4 drops[4];
    Hand hand;
    float4 watch;
    uint4 watchEv;
    float4 edgePh;
    uint4 wraps;
};

struct Lite {
    float2 pos;
    uint kr;
    uint col;
    uint vel;
    uint s0_;
    uint s1_;
    uint pad;
};

static const uint FIRST_LIFE = 5u;
static const uint CYST = 14u;
static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint JELLY_TORN = 1073741824u;
static const uint JELLY_PIERCED = 2147483648u;
static const uint TEAR_SPILL = 38u;
static const uint LIVE_AT = 524289u;
static const uint LIVE_BIT = 2147483648u;
static const uint JELLY_WALL = 65536u;
static const uint JELLY_PIERCE = 131072u;
static const uint JELLY_RENT = 262144u;
static const uint JELLY_HOLE = 524288u;
static const uint JELLY_PAD = 3u;
static const uint BW = 9u;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer sortedFull : register(u2);
RWByteAddressBuffer sortedLite : register(u3);
RWByteAddressBuffer cellStart : register(u6);
RWByteAddressBuffer aux : register(u8);
RWByteAddressBuffer intent : register(u9);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer livingList : register(u12);
RWByteAddressBuffer frameCtr : register(u13);
RWByteAddressBuffer bondsNow : register(u15);
groupshared uint wgCount;
groupshared uint wgBase;

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

uint genOf(uint info_1)
{
    return ((info_1 >> 16u) & 255u);
}

uint orderOf(uint info_2)
{
    return (info_2 >> 30u);
}

bool tailCell(Genome g, uint info_3)
{
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;

    if ((g.dev.x < 2147483648u)) {
        local_17 = (g.adhesion > 0.15);
    } else {
        local_17 = false;
    }
    bool _e12 = local_17;
    if (_e12) {
        local_18 = (g.tail.x > 0.0);
    } else {
        local_18 = false;
    }
    bool _e20 = local_18;
    if (_e20) {
        const uint _e23 = orderOf(info_3);
        local_19 = (_e23 == 2u);
    } else {
        local_19 = false;
    }
    bool _e27 = local_19;
    return _e27;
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

Lite ConstructLite(float2 arg0, uint arg1, uint arg2, uint arg3, uint arg4, uint arg5, uint arg6) {
    Lite ret = (Lite)0;
    ret.pos = arg0;
    ret.kr = arg1;
    ret.col = arg2;
    ret.vel = arg3;
    ret.s0_ = arg4;
    ret.s1_ = arg5;
    ret.pad = arg6;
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

[numthreads(256, 1, 1)]
void scatterMain(uint3 gid : SV_DispatchThreadID, uint l : SV_GroupIndex)
{
    if (l == 0) {
        wgCount = (uint)0;
    }
    if (l == 0) {
        wgBase = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    uint dst_ = NONE;
    uint slot = NONE;
    uint2 partners = (4294967295u).xx;
    uint k = 0u;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    uint jelly = 0u;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;

    if ((l == 0u)) {
        { uint dummy = 0; InterlockedExchange(wgCount, 0u, dummy); }
    }
    GroupMemoryBarrierWithGroupSync();
    uint i = gid.x;
    uint _e13 = sim.count;
    if ((i < _e13)) {
        uint2 a_1 = asuint(aux.Load2(i*8));
        const uint _e18 = sortedAt(a_1);
        dst_ = _e18;
        Particle p = ConstructParticle(asfloat(parts.Load2(i*40+0)), asfloat(parts.Load2(i*40+8)), asuint(parts.Load(i*40+16)), asfloat(parts.Load(i*40+20)), asfloat(parts.Load(i*40+24)), asuint(parts.Load(i*40+28)), asuint(parts.Load(i*40+32)), asuint(parts.Load(i*40+36)));
        uint _e23 = dst_;
        {
            Particle _value3 = p;
            sortedFull.Store2(_e23*40+0, asuint(_value3.pos));
            sortedFull.Store2(_e23*40+8, asuint(_value3.vel));
            sortedFull.Store(_e23*40+16, asuint(_value3.kind));
            sortedFull.Store(_e23*40+20, asuint(_value3.energy));
            sortedFull.Store(_e23*40+24, asuint(_value3.age));
            sortedFull.Store(_e23*40+28, asuint(_value3.id));
            sortedFull.Store(_e23*40+32, asuint(_value3.col));
            sortedFull.Store(_e23*40+36, asuint(_value3.info));
        }
        if ((p.kind >= FIRST_LIFE)) {
            uint2 loop_bound = uint2(4294967295u, 4294967295u);
            bool loop_init = true;
            while(true) {
                if (all(loop_bound == uint2(0u, 0u))) { break; }
                loop_bound -= uint2(loop_bound.y == 0u, 1u);
                if (!loop_init) {
                    uint _e59 = k;
                    k = (_e59 + 1u);
                }
                loop_init = false;
                uint _e33 = k;
                if ((_e33 < 2u)) {
                } else {
                    break;
                }
                {
                    uint _e38 = k;
                    uint j = asuint(intent.Load((_e38 + 2u)*4+i*16));
                    uint _e45 = sim.count;
                    if ((j < _e45)) {
                        local = (j != i);
                    } else {
                        local = false;
                    }
                    bool _e51 = local;
                    if (_e51) {
                        uint _e52 = k;
                        uint2 _e56 = asuint(aux.Load2(j*8));
                        const uint _e57 = sortedAt(_e56);
                        partners[min(uint(_e52), 1u)] = _e57;
                    }
                }
            }
        }
        uint _e62 = dst_;
        uint _e67 = partners.x;
        bondsNow.Store((_e62 * BW)*4, asuint(_e67));
        uint _e69 = dst_;
        uint _e76 = partners.y;
        bondsNow.Store(((_e69 * BW) + 1u)*4, asuint(_e76));
        uint _e78 = dst_;
        bondsNow.Store(((_e78 * BW) + 2u)*4, asuint(0u));
        const uint _e86 = roleOf(p.info);
        uint4 _e92 = asuint(genomes.Load4(_e86*16+0+p.kind*224));
        uint2 sig = _e92.xy;
        if ((p.kind >= FIRST_LIFE)) {
            float _e105 = asfloat(genomes.Load(152+p.kind*224));
            local_1 = (_e105 > 0.4);
        } else {
            local_1 = false;
        }
        bool _e109 = local_1;
        uint plant = (_e109 ? 4096u : 0u);
        if ((p.kind >= FIRST_LIFE)) {
            float _e122 = asfloat(genomes.Load(104+p.kind*224));
            local_2 = (_e122 > 0.5);
        } else {
            local_2 = false;
        }
        bool _e126 = local_2;
        if (_e126) {
            float _e133 = asfloat(genomes.Load(152+p.kind*224));
            local_3 = (_e133 <= 0.4);
        } else {
            local_3 = false;
        }
        bool _e137 = local_3;
        uint hunter = (_e137 ? 16384u : 0u);
        if ((p.kind >= FIRST_LIFE)) {
            Genome _e149 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p.kind*224+0+0)), asuint(genomes.Load4(p.kind*224+0+16)), asuint(genomes.Load4(p.kind*224+0+32))), asuint(genomes.Load4(p.kind*224+48)), asfloat(genomes.Load(p.kind*224+64)), asfloat(genomes.Load(p.kind*224+68)), asfloat(genomes.Load(p.kind*224+72)), asfloat(genomes.Load(p.kind*224+76)), asfloat(genomes.Load(p.kind*224+80)), asfloat(genomes.Load(p.kind*224+84)), asfloat(genomes.Load(p.kind*224+88)), asfloat(genomes.Load(p.kind*224+92)), asfloat(genomes.Load(p.kind*224+96)), asfloat(genomes.Load(p.kind*224+100)), asfloat(genomes.Load(p.kind*224+104)), asfloat(genomes.Load(p.kind*224+108)), asfloat(genomes.Load(p.kind*224+112)), asfloat(genomes.Load(p.kind*224+116)), asfloat(genomes.Load(p.kind*224+120)), asfloat(genomes.Load(p.kind*224+124)), asfloat(genomes.Load(p.kind*224+128)), asfloat(genomes.Load(p.kind*224+132)), asfloat(genomes.Load(p.kind*224+136)), asfloat(genomes.Load(p.kind*224+140)), asfloat(genomes.Load(p.kind*224+144)), asfloat(genomes.Load(p.kind*224+148)), asfloat(genomes.Load(p.kind*224+152)), asuint(genomes.Load(p.kind*224+156)), asuint(genomes.Load(p.kind*224+160)), asuint(genomes.Load(p.kind*224+164)), asfloat(genomes.Load(p.kind*224+168)), asuint(genomes.Load(p.kind*224+172)), asfloat(genomes.Load(p.kind*224+176)), asfloat(genomes.Load(p.kind*224+180)), asfloat(genomes.Load(p.kind*224+184)), asfloat(genomes.Load(p.kind*224+188)), asfloat(genomes.Load4(p.kind*224+192)), asfloat(genomes.Load4(p.kind*224+208)));
            const bool _e151 = tailCell(_e149, p.info);
            local_4 = _e151;
        } else {
            local_4 = false;
        }
        bool _e153 = local_4;
        uint tailBit = (_e153 ? 32768u : 0u);
        if ((p.kind >= FIRST_LIFE)) {
            local_5 = ((p.info & 15u) == CYST);
        } else {
            local_5 = false;
        }
        bool cyst = local_5;
        if (true) {
            local_6 = (p.kind >= FIRST_LIFE);
        } else {
            local_6 = false;
        }
        bool _e176 = local_6;
        if (_e176) {
            local_7 = !(cyst);
        } else {
            local_7 = false;
        }
        bool _e181 = local_7;
        if (_e181) {
            float _e189 = asfloat(genomes.Load(12+208+p.kind*224));
            local_8 = (_e189 >= 0.5);
        } else {
            local_8 = false;
        }
        bool _e193 = local_8;
        if (_e193) {
            float photo = asfloat(genomes.Load(152+p.kind*224));
            float adh = asfloat(genomes.Load(176+p.kind*224));
            uint _e202 = partners.x;
            if (!((_e202 != NONE))) {
                uint _e209 = partners.y;
                local_9 = (_e209 != NONE);
            } else {
                local_9 = true;
            }
            bool bonded = local_9;
            if ((photo > 0.55)) {
                if (!(bonded)) {
                    local_11 = ((p.info & JELLY_TORN) != 0u);
                } else {
                    local_11 = true;
                }
                bool _e227 = local_11;
                local_10 = _e227;
            } else {
                local_10 = false;
            }
            bool _e229 = local_10;
            if (_e229) {
                local_12 = (adh > 0.15);
            } else {
                local_12 = false;
            }
            bool _e235 = local_12;
            if (_e235) {
                uint _e240 = asuint(genomes.Load(0+48+p.kind*224));
                local_13 = (_e240 < 2147483648u);
            } else {
                local_13 = false;
            }
            bool _e244 = local_13;
            if (_e244) {
                local_14 = (tailBit == 0u);
            } else {
                local_14 = false;
            }
            bool _e250 = local_14;
            if (_e250) {
                local_15 = (((adh - 0.5) / 0.4) <= 0.9);
            } else {
                local_15 = false;
            }
            bool _e260 = local_15;
            if (_e260) {
                const uint _e273 = genOf(p.info);
                jelly = (((p.info & JELLY_TORN) == 0u) ? JELLY_WALL : ((_e273 < TEAR_SPILL) ? (JELLY_RENT | (((p.info & JELLY_PIERCED) != 0u) ? JELLY_HOLE : 0u)) : 0u));
            }
            if ((photo <= 0.4)) {
                float _e290 = asfloat(genomes.Load(88+p.kind*224));
                float _e292 = asfloat(genomes.Load(124+p.kind*224));
                float _e297 = asfloat(genomes.Load(80+p.kind*224));
                float _e301 = asfloat(genomes.Load(92+p.kind*224));
                float _e304 = asfloat(genomes.Load(88+p.kind*224));
                local_16 = (p.energy < (((_e290 + (1.3 * _e292)) + max(0.0, (((60.0 * _e297) / _e301) - _e304))) * 1.0));
            } else {
                local_16 = false;
            }
            bool _e313 = local_16;
            if (_e313) {
                jelly = JELLY_PIERCE;
            }
        }
        uint _e316 = dst_;
        uint _e326 = jelly;
        float2 _e333 = p.vel;
        float _e341 = asfloat(genomes.Load(124+p.kind*224));
        uint _e353 = jelly;
        uint _e359 = jelly;
        {
            Lite _value3 = ConstructLite(p.pos, ((((((p.kind | (_e86 << 10u)) | plant) | hunter) | tailBit) | _e326) | (cyst ? 8192u : 0u)), p.col, (f32tof16(_e333[0]) | f32tof16(_e333[1]) << 16), sig.x, sig.y, ((asuint(((0.085 * _e341) * (1.0 - (0.12 * float(_e86))))) & 4294967292u) | (((_e359 & JELLY_RENT) != 0u) ? JELLY_PAD : ((_e353 >> 16u) & JELLY_PAD))));
            sortedLite.Store2(_e316*32+0, asuint(_value3.pos));
            sortedLite.Store(_e316*32+8, asuint(_value3.kr));
            sortedLite.Store(_e316*32+12, asuint(_value3.col));
            sortedLite.Store(_e316*32+16, asuint(_value3.vel));
            sortedLite.Store(_e316*32+20, asuint(_value3.s0_));
            sortedLite.Store(_e316*32+24, asuint(_value3.s1_));
            sortedLite.Store(_e316*32+28, asuint(_value3.pad));
        }
        if ((p.kind >= FIRST_LIFE)) {
            uint _e372; InterlockedAdd(wgCount, 1u, _e372);
            slot = _e372;
        }
    }
    GroupMemoryBarrierWithGroupSync();
    if ((l == 0u)) {
        uint _e379; InterlockedOr(wgCount, 0, _e379);
        uint _e380; frameCtr.InterlockedAdd(0, _e379, _e380);
        wgBase = _e380;
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e382 = wgBase;
    GroupMemoryBarrierWithGroupSync();
    uint _e383 = slot;
    if ((_e383 != NONE)) {
        uint _e387 = slot;
        uint _e390 = dst_;
        livingList.Store((_e382 + _e387)*4, asuint(_e390));
        return;
    } else {
        return;
    }
}
