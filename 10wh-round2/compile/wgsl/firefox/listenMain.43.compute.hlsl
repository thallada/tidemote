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

struct Thermal {
    float perf;
    float stress;
    float x;
    bool torpid;
};

struct ListenU {
    float2 center_;
    float2 half_;
    float2 world;
    uint count;
    uint seed;
    float now;
    float window;
    float vscale;
    uint selKind;
    float4 keep[4];
    float slack;
    float level;
    float p0_;
    float p1_;
};

static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint HUSK = 2u;
static const uint LITTER = 32768u;
static const uint CYST = 14u;
static const uint WOKE = 15u;
static const uint STONE = 3u;
static const uint FRAMBOID = 4u;
static const uint CALCIFIED = 14u;
static const uint NONE = 4294967295u;
static const uint JELLY_TORN = 1073741824u;
static const uint JELLY_PIERCED = 2147483648u;
static const uint TEAR_FAST = 24u;

cbuffer lu : register(b0) { ListenU lu; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
RWByteAddressBuffer lout : register(u3);
ByteAddressBuffer heatField : register(t4);
ByteAddressBuffer intent : register(t5);
groupshared uint wc[48];

float clockDiff(float a, float b)
{
    float d_1 = (a - b);
    return (d_1 - (32768.0 * round((d_1 / 32768.0))));
}

float tearSecs(uint c, float frac_)
{
    return ((c < TEAR_FAST) ? ((float(c) + frac_) / 8.0) : (3.0 + (((float(c) - 24.0) + frac_) / 2.0)));
}

bool sheathOf(Genome g)
{
    bool local_16 = (bool)0;

    if ((g.photo > 0.55)) {
        local_16 = (g.tail.w >= 0.5);
    } else {
        local_16 = false;
    }
    bool _e11 = local_16;
    return _e11;
}

uint pcgHash(uint v)
{
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

uint genOf(uint info)
{
    return ((info >> 16u) & 255u);
}

float thermoOf(Genome g_1)
{
    return (float((g_1.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_2, float t_1, float specBonus, float torporAt, float flat, float warm)
{
    float x = ((t_1 - g_2.topt) / max(g_2.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_2.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y = ((x > 0.0) ? (max((x - flat), 0.0) / warm) : min((x + flat), 0.0));
    bool torpid = (x < -(torporAt));
    const Thermal thermal = ConstructThermal((torpid ? 0.0 : (peak * exp((-(y) * y)))), smoothstep(0.3, 0.9, abs(x)), x, torpid);
    return thermal;
}

bool eventIn(Particle p, uint code, float window, float slack)
{
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;

    if ((code == 3u)) {
        if (!((p.kind == HUSK))) {
            local_18 = (p.kind == SILT);
        } else {
            local_18 = true;
        }
        bool _e18 = local_18;
        local_17 = _e18;
    } else {
        local_17 = false;
    }
    bool _e20 = local_17;
    bool early = ((p.kind >= FIRST_LIFE) ? (code == 9u) : _e20);
    return (p.age < (window + (early ? slack : -(slack))));
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float blockAt(uint base, float2 p_1)
{
    float2 _e4 = lu.world;
    int2 g_3 = naga_f2i32(_e4);
    float2 u = (p_1 - (0.5).xx);
    int2 i = naga_f2i32(floor(u));
    float2 t_2 = (u - floor(u));
    int x0_ = naga_mod(asint(asuint(naga_mod(i.x, g_3.x)) + asuint(g_3.x)), g_3.x);
    int x1_ = naga_mod(asint(asuint(x0_) + asuint(int(1))), g_3.x);
    int y0_ = naga_mod(asint(asuint(naga_mod(i.y, g_3.y)) + asuint(g_3.y)), g_3.y);
    int y1_ = naga_mod(asint(asuint(y0_) + asuint(int(1))), g_3.y);
    uint row0_ = (base + uint(asint(asuint(y0_) * asuint(g_3.x))));
    uint row1_ = (base + uint(asint(asuint(y1_) * asuint(g_3.x))));
    float _e47 = asfloat(heatField.Load((row0_ + uint(x0_))*4));
    float _e52 = asfloat(heatField.Load((row0_ + uint(x1_))*4));
    float _e59 = asfloat(heatField.Load((row1_ + uint(x0_))*4));
    float _e64 = asfloat(heatField.Load((row1_ + uint(x1_))*4));
    return lerp(lerp(_e47, _e52, t_2.x), lerp(_e59, _e64, t_2.x), t_2.y);
}

float waterTempAt(float2 p_2)
{
    const float _e2 = blockAt(0u, p_2);
    return _e2;
}

float iceAt(float2 p_3)
{
    const float _e2 = blockAt(1572864u, p_3);
    return _e2;
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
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
void listenMain(uint3 gid : SV_DispatchThreadID, uint l : SV_GroupIndex)
{
    [loop]
    for (uint zero_flat_index = l; zero_flat_index < 48u; zero_flat_index += 256u) {
        uint zero_index = zero_flat_index;
        wc[zero_index] = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    float2 d = (float2)0;
    bool local = (bool)0;
    uint t = NONE;
    bool isJellyPop = false;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    float keep = (float)0;
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;

    if ((l < 48u)) {
        { uint dummy = 0; InterlockedExchange(wc[min(uint(l), 47u)], 0u, dummy); }
    }
    GroupMemoryBarrierWithGroupSync();
    uint i_1 = gid.x;
    uint _e10 = lu.count;
    if ((i_1 < _e10)) {
        Particle p_4 = ConstructParticle(asfloat(parts.Load2(i_1*40+0)), asfloat(parts.Load2(i_1*40+8)), asuint(parts.Load(i_1*40+16)), asfloat(parts.Load(i_1*40+20)), asfloat(parts.Load(i_1*40+24)), asuint(parts.Load(i_1*40+28)), asuint(parts.Load(i_1*40+32)), asuint(parts.Load(i_1*40+36)));
        float2 _e18 = lu.center_;
        d = (p_4.pos - _e18);
        float2 _e21 = d;
        float2 _e24 = lu.world;
        float2 _e25 = d;
        float2 _e28 = lu.world;
        d = (_e21 - (_e24 * round((_e25 / _e28))));
        float _e34 = d.x;
        float _e39 = lu.half_.x;
        if ((abs(_e34) <= _e39)) {
            float _e44 = d.y;
            float _e49 = lu.half_.y;
            local = (abs(_e44) <= _e49);
        } else {
            local = false;
        }
        bool inView = local;
        bool life = (p_4.kind >= FIRST_LIFE);
        float speed = length(p_4.vel);
        uint code_1 = (p_4.info & 15u);
        if (life) {
            uint _e64; InterlockedAdd(wc[32], 1u, _e64);
            uint _e72; InterlockedAdd(wc[33], naga_f2u32((min(speed, 50.0) * 1000.0)), _e72);
        }
        if (inView) {
            uint _e76; InterlockedAdd(wc[34], 1u, _e76);
            if (life) {
                uint _e80; InterlockedAdd(wc[30], 1u, _e80);
                uint _e88; InterlockedAdd(wc[31], naga_f2u32((min(speed, 50.0) * 1000.0)), _e88);
            } else {
                if ((p_4.kind == STONE)) {
                    uint _e95; InterlockedAdd(wc[41], 1u, _e95);
                } else {
                    if ((p_4.kind == HUSK)) {
                        uint _e102; InterlockedAdd(wc[45], 1u, _e102);
                    } else {
                        if ((p_4.kind == SILT)) {
                            uint _e109; InterlockedAdd(wc[46], 1u, _e109);
                        } else {
                            if ((p_4.kind == FRAMBOID)) {
                                uint _e116; InterlockedAdd(wc[47], 1u, _e116);
                            }
                        }
                    }
                }
            }
            const float _e118 = iceAt(p_4.pos);
            if ((_e118 > 0.3)) {
                uint _e124; InterlockedAdd(wc[43], 1u, _e124);
            }
        }
        if (life) {
            Genome g_4 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_4.kind*224+0+0)), asuint(genomes.Load4(p_4.kind*224+0+16)), asuint(genomes.Load4(p_4.kind*224+0+32))), asuint(genomes.Load4(p_4.kind*224+48)), asfloat(genomes.Load(p_4.kind*224+64)), asfloat(genomes.Load(p_4.kind*224+68)), asfloat(genomes.Load(p_4.kind*224+72)), asfloat(genomes.Load(p_4.kind*224+76)), asfloat(genomes.Load(p_4.kind*224+80)), asfloat(genomes.Load(p_4.kind*224+84)), asfloat(genomes.Load(p_4.kind*224+88)), asfloat(genomes.Load(p_4.kind*224+92)), asfloat(genomes.Load(p_4.kind*224+96)), asfloat(genomes.Load(p_4.kind*224+100)), asfloat(genomes.Load(p_4.kind*224+104)), asfloat(genomes.Load(p_4.kind*224+108)), asfloat(genomes.Load(p_4.kind*224+112)), asfloat(genomes.Load(p_4.kind*224+116)), asfloat(genomes.Load(p_4.kind*224+120)), asfloat(genomes.Load(p_4.kind*224+124)), asfloat(genomes.Load(p_4.kind*224+128)), asfloat(genomes.Load(p_4.kind*224+132)), asfloat(genomes.Load(p_4.kind*224+136)), asfloat(genomes.Load(p_4.kind*224+140)), asfloat(genomes.Load(p_4.kind*224+144)), asfloat(genomes.Load(p_4.kind*224+148)), asfloat(genomes.Load(p_4.kind*224+152)), asuint(genomes.Load(p_4.kind*224+156)), asuint(genomes.Load(p_4.kind*224+160)), asuint(genomes.Load(p_4.kind*224+164)), asfloat(genomes.Load(p_4.kind*224+168)), asuint(genomes.Load(p_4.kind*224+172)), asfloat(genomes.Load(p_4.kind*224+176)), asfloat(genomes.Load(p_4.kind*224+180)), asfloat(genomes.Load(p_4.kind*224+184)), asfloat(genomes.Load(p_4.kind*224+188)), asfloat(genomes.Load4(p_4.kind*224+192)), asfloat(genomes.Load4(p_4.kind*224+208)));
            const bool _e133 = sheathOf(g_4);
            if (_e133) {
                local_1 = (g_4.dev.x < 2147483648u);
            } else {
                local_1 = false;
            }
            bool isJelly = local_1;
            if (inView) {
                if ((code_1 == CYST)) {
                    uint _e147; InterlockedAdd(wc[36], 1u, _e147);
                } else {
                    uint4 it = asuint(intent.Load4(i_1*16));
                    const float _e152 = waterTempAt(p_4.pos);
                    const float _e153 = thermoOf(g_4);
                    if ((it.w != NONE)) {
                        local_2 = (it.w != it.z);
                    } else {
                        local_2 = false;
                    }
                    bool _e169 = local_2;
                    float warmth = (_e152 + ((4.0 * _e153) * (1.0 + (0.5 * (float((it.z != NONE)) + float(_e169))))));
                    const Thermal _e182 = thermalState(g_4, warmth, 0.25, 1.25, 0.5, 0.6);
                    if (_e182.torpid) {
                        uint _e187; InterlockedAdd(wc[37], 1u, _e187);
                    } else {
                        t = 15u;
                        if ((_e182.x > 0.6)) {
                            uint _e195; InterlockedAdd(wc[38], 1u, _e195);
                        }
                        if ((g_4.photo > 0.4)) {
                            uint _e202; InterlockedAdd(wc[39], 1u, _e202);
                            uint _e216; InterlockedAdd(wc[44], naga_f2u32((clamp((p_4.energy / max(g_4.reproE, 0.0001)), 0.0, 1.5) * 100.0)), _e216);
                        }
                    }
                    if (!((it.z != NONE))) {
                        local_3 = (it.w != NONE);
                    } else {
                        local_3 = true;
                    }
                    bool _e227 = local_3;
                    if (_e227) {
                        uint _e231; InterlockedAdd(wc[40], 1u, _e231);
                    }
                    if (isJelly) {
                        local_4 = ((p_4.info & JELLY_TORN) == 0u);
                    } else {
                        local_4 = false;
                    }
                    bool _e240 = local_4;
                    if (_e240) {
                        uint _e244; InterlockedAdd(wc[42], 1u, _e244);
                    }
                }
            }
            if (isJelly) {
                local_5 = ((p_4.info & 3221225472u) == 3221225472u);
            } else {
                local_5 = false;
            }
            bool _e253 = local_5;
            if (_e253) {
                const uint _e255 = genOf(p_4.info);
                float _e258 = lu.now;
                float _e264 = lu.now;
                float _e267 = lu.window;
                uint dtTicks = naga_f2u32(max(0.0, (floor((_e258 * 8.0)) - floor(((_e264 - _e267) * 8.0)))));
                if ((_e255 < TEAR_FAST)) {
                    local_6 = (_e255 <= dtTicks);
                } else {
                    local_6 = false;
                }
                bool _e282 = local_6;
                if (_e282) {
                    isJellyPop = true;
                }
            }
        }
        float _e286 = lu.window;
        float _e289 = lu.slack;
        const bool _e290 = eventIn(p_4, code_1, _e286, _e289);
        if (_e290) {
            if (life) {
                if ((code_1 == 9u)) {
                    t = 0u;
                    Genome g_5 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_4.kind*224+0+0)), asuint(genomes.Load4(p_4.kind*224+0+16)), asuint(genomes.Load4(p_4.kind*224+0+32))), asuint(genomes.Load4(p_4.kind*224+48)), asfloat(genomes.Load(p_4.kind*224+64)), asfloat(genomes.Load(p_4.kind*224+68)), asfloat(genomes.Load(p_4.kind*224+72)), asfloat(genomes.Load(p_4.kind*224+76)), asfloat(genomes.Load(p_4.kind*224+80)), asfloat(genomes.Load(p_4.kind*224+84)), asfloat(genomes.Load(p_4.kind*224+88)), asfloat(genomes.Load(p_4.kind*224+92)), asfloat(genomes.Load(p_4.kind*224+96)), asfloat(genomes.Load(p_4.kind*224+100)), asfloat(genomes.Load(p_4.kind*224+104)), asfloat(genomes.Load(p_4.kind*224+108)), asfloat(genomes.Load(p_4.kind*224+112)), asfloat(genomes.Load(p_4.kind*224+116)), asfloat(genomes.Load(p_4.kind*224+120)), asfloat(genomes.Load(p_4.kind*224+124)), asfloat(genomes.Load(p_4.kind*224+128)), asfloat(genomes.Load(p_4.kind*224+132)), asfloat(genomes.Load(p_4.kind*224+136)), asfloat(genomes.Load(p_4.kind*224+140)), asfloat(genomes.Load(p_4.kind*224+144)), asfloat(genomes.Load(p_4.kind*224+148)), asfloat(genomes.Load(p_4.kind*224+152)), asuint(genomes.Load(p_4.kind*224+156)), asuint(genomes.Load(p_4.kind*224+160)), asuint(genomes.Load(p_4.kind*224+164)), asfloat(genomes.Load(p_4.kind*224+168)), asuint(genomes.Load(p_4.kind*224+172)), asfloat(genomes.Load(p_4.kind*224+176)), asfloat(genomes.Load(p_4.kind*224+180)), asfloat(genomes.Load(p_4.kind*224+184)), asfloat(genomes.Load(p_4.kind*224+188)), asfloat(genomes.Load4(p_4.kind*224+192)), asfloat(genomes.Load4(p_4.kind*224+208)));
                    if ((g_5.depth > 0u)) {
                        float _e306 = lu.now;
                        const float _e309 = clockDiff(g_5.born, (_e306 - p_4.age));
                        local_7 = (abs(_e309) < 0.05);
                    } else {
                        local_7 = false;
                    }
                    bool _e314 = local_7;
                    if (_e314) {
                        t = 1u;
                    }
                } else {
                    if ((code_1 == 8u)) {
                        t = 2u;
                    } else {
                        if ((code_1 == WOKE)) {
                            t = 7u;
                        } else {
                            if ((code_1 == CYST)) {
                                t = 14u;
                            }
                        }
                    }
                }
            } else {
                if ((p_4.kind == HUSK)) {
                    if ((code_1 == 10u)) {
                        t = 10u;
                    } else {
                        if ((code_1 == 2u)) {
                            t = 4u;
                        } else {
                            if ((code_1 == 3u)) {
                                t = (((p_4.info & LITTER) != 0u) ? 9u : 5u);
                            } else {
                                if ((code_1 == 1u)) {
                                    const float _e347 = iceAt(p_4.pos);
                                    if (!((_e347 > 0.1))) {
                                        const float _e354 = waterTempAt(p_4.pos);
                                        local_8 = (_e354 <= 1.5);
                                    } else {
                                        local_8 = true;
                                    }
                                    bool cold = local_8;
                                    float _e363 = lu.level;
                                    if ((_e363 < 0.99)) {
                                        local_9 = (speed < 0.015);
                                    } else {
                                        local_9 = false;
                                    }
                                    bool _e371 = local_9;
                                    t = (cold ? 11u : (_e371 ? 12u : 3u));
                                }
                            }
                        }
                    }
                } else {
                    if ((p_4.kind == SILT)) {
                        if ((code_1 == 3u)) {
                            t = 6u;
                        } else {
                            if (!((code_1 == 7u))) {
                                local_10 = (code_1 == 13u);
                            } else {
                                local_10 = true;
                            }
                            bool _e389 = local_10;
                            if (_e389) {
                                t = 13u;
                            }
                        }
                    } else {
                        if ((p_4.kind == STONE)) {
                            local_11 = (code_1 == CALCIFIED);
                        } else {
                            local_11 = false;
                        }
                        bool _e399 = local_11;
                        if (_e399) {
                            t = 13u;
                        }
                    }
                }
            }
        }
        bool _e401 = isJellyPop;
        if (_e401) {
            t = 8u;
        }
        uint _e403 = t;
        if ((_e403 != NONE)) {
            uint _e406 = t;
            if ((_e406 < 15u)) {
                uint _e411 = t;
                uint _e413 = t;
                uint _e417; InterlockedAdd(wc[min(uint((inView ? _e413 : (15u + _e411))), 47u)], 1u, _e417);
            }
            uint _e420 = t;
            uint _e424 = t;
            float _e428 = lu.keep[naga_div(_e420, 4u)][naga_mod(_e424, 4u)];
            keep = _e428;
            uint _e430 = t;
            if ((_e430 == 15u)) {
                uint _e438 = lu.selKind;
                local_12 = (p_4.kind == _e438);
            } else {
                local_12 = false;
            }
            bool _e441 = local_12;
            if (_e441) {
                keep = 1.0;
            }
            if (inView) {
                uint _e448 = lu.seed;
                uint _e449 = t;
                const uint _e451 = pcgHash((_e448 + _e449));
                const uint _e453 = pcgHash((p_4.id ^ _e451));
                float _e459 = keep;
                local_13 = ((float((_e453 >> 8u)) / 16777216.0) < _e459);
            } else {
                local_13 = false;
            }
            bool _e462 = local_13;
            if (_e462) {
                uint _e466; lout.InterlockedAdd(140, 1u, _e466);
                if ((_e466 < 512u)) {
                    uint o = (64u + (_e466 * 6u));
                    float2 _e473 = d;
                    float2 _e476 = lu.half_;
                    float2 uv = clamp((((_e473 / _e476) * 0.5) + (0.5).xx), (0.0).xx, (1.0).xx);
                    uint _e498 = t;
                    if ((_e498 == 13u)) {
                        local_14 = (p_4.kind == SILT);
                    } else {
                        local_14 = false;
                    }
                    bool _e507 = local_14;
                    uint roleBits = (_e507 ? ((code_1 == 13u) ? 1u : 0u) : ((p_4.info >> 4u) & 3u));
                    uint _e511 = t;
                    float _e529 = lu.vscale;
                    { uint dummy_1 = 0; lout.InterlockedExchange(o*4, ((((_e511 | ((p_4.kind & 1023u) << 4u)) | (roleBits << 14u)) | ((p_4.id & 255u) << 16u)) | (naga_f2u32((clamp((speed / _e529), 0.0, 1.0) * 255.0)) << 24u)), dummy_1); }
                    { uint dummy_2 = 0; lout.InterlockedExchange((o + 1u)*4, (uint(round(clamp(uv[0], 0.0, 1.0) * 65535.0)) | uint(round(clamp(uv[1], 0.0, 1.0) * 65535.0)) << 16), dummy_2); }
                    float _e549 = asfloat(genomes.Load(88+p_4.kind*224));
                    float reproE = max(_e549, 0.0001);
                    uint _e558 = t;
                    const uint _e563 = genOf(p_4.info);
                    float _e566 = lu.now;
                    const float _e570 = tearSecs(_e563, frac((_e566 * 8.0)));
                    uint _e571 = t;
                    float val = ((_e571 == 8u) ? _e570 : ((_e558 == 15u) ? clamp((p_4.energy / reproE), 0.0, 1.5) : p_4.age));
                    { uint dummy_3 = 0; lout.InterlockedExchange((o + 2u)*4, asuint(val), dummy_3); }
                    { uint dummy_4 = 0; lout.InterlockedExchange((o + 3u)*4, p_4.col, dummy_4); }
                    float2 _e589 = p_4.vel;
                    { uint dummy_5 = 0; lout.InterlockedExchange((o + 4u)*4, (f32tof16(_e589[0]) | f32tof16(_e589[1]) << 16), dummy_5); }
                    { uint dummy_6 = 0; lout.InterlockedExchange((o + 5u)*4, p_4.id, dummy_6); }
                }
            }
        }
    }
    GroupMemoryBarrierWithGroupSync();
    if ((l < 48u)) {
        local_15 = (l != 35u);
    } else {
        local_15 = false;
    }
    bool _e603 = local_15;
    if (_e603) {
        uint v_1; InterlockedOr(wc[min(uint(l), 47u)], 0, v_1);
        if ((v_1 > 0u)) {
            uint _e611; lout.InterlockedAdd(l*4, v_1, _e611);
            return;
        } else {
            return;
        }
    } else {
        return;
    }
}
