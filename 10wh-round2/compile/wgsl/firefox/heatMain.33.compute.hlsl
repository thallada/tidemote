struct Frond {
    float2 c;
    float2 ax;
    float L;
    float W;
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

static const uint MAX_CELLS = 524288u;
static const uint HEAT_ACC_WORDS = 1048644u;
static const bool HEAT_ON = true;
static const bool POND = true;
static const bool IDLE_HAND = false;
static const bool IDLE_DRY = false;
static const bool IDLE_RAIN = false;
static const bool IDLE_DUCK = false;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer ledger : register(u11);
ByteAddressBuffer stoneCells : register(t22);
ByteAddressBuffer thermal : register(t18);
RWByteAddressBuffer heatNext : register(u19);
groupshared uint iceCells;
groupshared uint hotCells;
groupshared uint heatTileBits[64];

float2 rot2_(float2 v, float a)
{
    float c_3 = cos(a);
    float s_1 = sin(a);
    return float2(((c_3 * v.x) - (s_1 * v.y)), ((s_1 * v.x) + (c_3 * v.y)));
}

float tideAt(float2 p, float2 world, float t, float4 w[4], float4 ph)
{
    float s = 0.0;
    float n = 0.0;
    uint k = 0u;

    float2 u = ((p / world) * 6.2831855);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e49 = k;
            k = (_e49 + 1u);
        }
        loop_init = false;
        uint _e14 = k;
        if ((_e14 < 4u)) {
        } else {
            break;
        }
        {
            float _e17 = s;
            uint _e18 = k;
            uint _e21 = k;
            uint _e26 = k;
            uint _e32 = k;
            uint _e37 = k;
            s = (_e17 + (w[min(uint(_e18), 3u)].w * sin(((((w[min(uint(_e21), 3u)].x * u.x) + (w[min(uint(_e26), 3u)].y * u.y)) + (w[min(uint(_e32), 3u)].z * t)) + ph[min(uint(_e37), 3u)]))));
            float _e43 = n;
            uint _e44 = k;
            n = (_e43 + w[min(uint(_e44), 3u)].w);
        }
    }
    float _e51 = s;
    float _e54 = n;
    return smoothstep(0.35, 1.9, ((_e51 * 2.7) / max(_e54, 0.001)));
}

float duckHash(float x)
{
    float p_1 = (float)0;

    p_1 = frac((x * 0.1031));
    float _e5 = p_1;
    float _e6 = p_1;
    p_1 = (_e5 * (_e6 + 33.33));
    float _e10 = p_1;
    float _e11 = p_1;
    float _e12 = p_1;
    p_1 = (_e10 * (_e11 + _e12));
    float _e15 = p_1;
    return frac(_e15);
}

Frond ConstructFrond(float2 arg0, float2 arg1, float arg2, float arg3) {
    Frond ret = (Frond)0;
    ret.c = arg0;
    ret.ax = arg1;
    ret.L = arg2;
    ret.W = arg3;
    return ret;
}

Frond frondOf(float4 lf, float4 lb, int k_1)
{
    Frond f = (Frond)0;

    float2 ax = float2(cos(lb.x), sin(lb.x));
    f = ConstructFrond(lf.xy, ax, lf.z, (lf.z * lb.z));
    if ((k_1 == int(0))) {
        Frond _e17 = f;
        const Frond frond = _e17;
        return frond;
    }
    float2 node = (lf.xy - ((ax * 0.7) * lf.z));
    float fk = float(k_1);
    float side = ((k_1 == int(2)) ? -1.0 : 1.0);
    const float _e34 = duckHash((lb.y + (fk * 3.1)));
    float back = (side * ((0.5 + (0.6 * _e34)) + ((k_1 == int(3)) ? 0.5 : 0.0)));
    const float2 _e47 = rot2_(-(ax), back);
    const float _e53 = duckHash((lb.y + (fk * 5.7)));
    const float _e60 = duckHash((lb.y + 9.3));
    float L = (lf.z * ((k_1 == int(3)) ? lerp(0.25, 0.4, _e60) : lerp(0.45, 0.85, _e53)));
    f.ax = _e47;
    f.L = L;
    const float _e77 = duckHash((lb.y + (fk * 7.9)));
    f.W = ((L * lb.z) * lerp(0.9, 1.05, _e77));
    f.c = (node + ((_e47 * 0.72) * L));
    Frond _e87 = f;
    const Frond frond_1 = _e87;
    return frond_1;
}

float3 frondAt(float2 p_2, Frond f_1, float2 world_1)
{
    float2 d = (float2)0;

    d = (p_2 - f_1.c);
    float2 _e6 = d;
    float2 _e7 = d;
    d = (_e6 - (world_1 * round((_e7 / world_1))));
    float2 _e12 = d;
    float x_5 = (dot(_e12, f_1.ax) / f_1.L);
    float _e20 = d.y;
    float _e25 = d.x;
    float y_4 = (((f_1.ax.x * _e20) - (f_1.ax.y * _e25)) / f_1.L);
    float r_1 = length(float2(x_5, ((y_4 * f_1.L) / (f_1.W * (1.0 + (0.12 * clamp(x_5, -1.0, 1.0)))))));
    return float3(x_5, y_4, ((r_1 - 1.0) * f_1.W));
}

int naga_f2i32(float value) {
    return int(clamp(value, -2147483600.0, 2147483500.0));
}

float duckShade(float2 p_3, float4 lf_1, float4 lb_1, float2 world_2)
{
    float sh = 0.0;
    int k_2 = int(0);

    if ((lf_1.w <= 0.0)) {
        return 0.0;
    }
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            int _e28 = k_2;
            k_2 = asint(asuint(_e28) + asuint(int(1)));
        }
        loop_init_1 = false;
        int _e12 = k_2;
        if ((_e12 <= naga_f2i32(lb_1.w))) {
        } else {
            break;
        }
        {
            int _e16 = k_2;
            const Frond _e17 = frondOf(lf_1, lb_1, _e16);
            const float3 _e18 = frondAt(p_3, _e17, world_2);
            float _e19 = sh;
            sh = max(_e19, (1.0 - smoothstep(-1.2, 1.2, _e18.z)));
        }
    }
    float _e31 = sh;
    return (lf_1.w * _e31);
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint heatAccAt()
{
    return (((NagaBufferLengthRW(ledger) - 0) / 4) - HEAT_ACC_WORDS);
}

uint pcg(uint v_1)
{
    uint s_2 = ((v_1 * 747796405u) + 2891336453u);
    uint w_1 = (((s_2 >> ((s_2 >> 28u) + 4u)) ^ s_2) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

float2 handD(float2 p_4, float2 c)
{
    float2 d_1 = (float2)0;

    d_1 = (p_4 - c);
    float2 _e4 = d_1;
    float2 _e7 = sim.world;
    float2 _e8 = d_1;
    float2 _e11 = sim.world;
    d_1 = (_e4 - (_e7 * round((_e8 / _e11))));
    float2 _e16 = d_1;
    return _e16;
}

float disc(float2 d_2, float r)
{
    return (1.0 - smoothstep((0.94 * r), r, length(d_2)));
}

float lampLight(float2 p_5, float l)
{
    bool local_2 = (bool)0;

    float4 lp = sim.hand.lamp;
    if (true) {
        local_2 = (lp.w == 0.0);
    } else {
        local_2 = true;
    }
    bool _e15 = local_2;
    if (_e15) {
        return l;
    }
    const float2 _e18 = handD(p_5, lp.xy);
    const float _e20 = disc(_e18, lp.z);
    float b = (lp.w * _e20);
    return ((b > 0.0) ? (l + b) : (l * (1.0 + b)));
}

float2 wakeFlow(float2 p_6)
{
    bool local_3 = (bool)0;
    float2 v_2 = (0.0).xx;
    uint k_3 = 0u;

    float R = sim.hand.wake.x;
    if (true) {
        local_3 = (R <= 0.0);
    } else {
        local_3 = true;
    }
    bool _e14 = local_3;
    if (_e14) {
        return (0.0).xx;
    }
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e43 = k_3;
            k_3 = (_e43 + 1u);
        }
        loop_init_2 = false;
        uint _e22 = k_3;
        if ((_e22 < 20u)) {
        } else {
            break;
        }
        {
            uint _e28 = k_3;
            float4 e_1 = sim.hand.eddies[_e28];
            const float2 _e32 = handD(p_6, e_1.xy);
            float2 _e33 = v_2;
            v_2 = (_e33 + (e_1.zw * ((R * R) / (dot(_e32, _e32) + (R * R)))));
        }
    }
    float2 _e45 = v_2;
    return _e45;
}

float2 dropFlow(float2 p_7)
{
    float2 v_3 = (0.0).xx;
    uint k_4 = 0u;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    float2 d_3 = (float2)0;

    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e91 = k_4;
            k_4 = (_e91 + 1u);
        }
        loop_init_3 = false;
        uint _e6 = k_4;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_4;
            float4 dr = sim.drops[_e11];
            float _e16 = sim.time;
            float age = (_e16 - dr.z);
            if ((dr.w > 0.0)) {
                local_4 = (age > 0.0);
            } else {
                local_4 = false;
            }
            bool _e27 = local_4;
            if (_e27) {
                local_5 = (age < 5.0);
            } else {
                local_5 = false;
            }
            bool _e33 = local_5;
            if (_e33) {
                d_3 = (p_7 - dr.xy);
                float2 _e37 = d_3;
                float2 _e40 = sim.world;
                float2 _e41 = d_3;
                float2 _e44 = sim.world;
                d_3 = (_e37 - (_e40 * round((_e41 / _e44))));
                float2 _e49 = d_3;
                float r_2 = length(_e49);
                float x_6 = ((r_2 - (age * 7.0)) / 2.5);
                float _e59 = sim.world.x;
                float _e63 = sim.world.y;
                float fade = (1.0 - smoothstep(0.3, 0.45, (r_2 / min(_e59, _e63))));
                float2 _e71 = v_3;
                float2 _e72 = d_3;
                v_3 = (_e71 + ((_e72 / (max(r_2, 0.001)).xx) * (((dr.w * exp((-(x_6) * x_6))) * (1.0 - (age / 5.0))) * fade)));
            }
        }
    }
    float2 _e93 = v_3;
    return _e93;
}

typedef float ret_Constructarray4_float_[4];
ret_Constructarray4_float_ Constructarray4_float_(float arg0, float arg1, float arg2, float arg3) {
    float ret[4] = { arg0, arg1, arg2, arg3 };
    return ret;
}

float2 openFlow(float2 p_8)
{
    float2 v_4 = (0.0).xx;
    float wph[4] = (float[4])0;
    uint k_5 = 0u;

    float _e6 = sim.wph0_;
    float _e9 = sim.wph1_;
    float _e12 = sim.wph2_;
    float _e15 = sim.wph3_;
    wph = Constructarray4_float_(_e6, _e9, _e12, _e15);
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e61 = k_5;
            k_5 = (_e61 + 1u);
        }
        loop_init_4 = false;
        uint _e20 = k_5;
        if ((_e20 < 4u)) {
        } else {
            break;
        }
        {
            uint _e25 = k_5;
            float4 w_2 = sim.waves[_e25];
            float _e38 = sim.time;
            uint _e41 = k_5;
            float _e43 = wph[min(uint(_e41), 3u)];
            float ph_1 = ((((w_2.x * p_8.x) + (w_2.y * p_8.y)) + (w_2.z * _e38)) + _e43);
            float2 _e45 = v_4;
            v_4 = (_e45 + (float2(w_2.y, -(w_2.x)) * ((cos(ph_1) * w_2.w) / max(length(w_2.xy), 0.0001))));
        }
    }
    float2 _e63 = v_4;
    float _e67 = sim.weather.x;
    const float2 _e69 = dropFlow(p_8);
    const float2 _e75 = wakeFlow(p_8);
    return (((_e63 * _e67) + (IDLE_RAIN ? (0.0).xx : _e69)) + _e75);
}

float2 swayK(float2 k_6)
{
    float2 _e3 = sim.world;
    float2 q = ((6.2831855).xx / _e3);
    return (round((k_6 / q)) * q);
}

float edgeSway(float2 p_9, float2 n_1, float2 flow)
{
    float t_3 = sim.time;
    float push = clamp((dot(flow, n_1) * 0.5), -0.9, 0.9);
    float4 ph_2 = sim.edgePh;
    const float2 _e18 = swayK(float2(0.747, 0.504));
    const float2 _e29 = swayK(float2(-0.252, 0.54600006));
    const float2 _e41 = swayK(float2(0.60899997, -2.0159998));
    float wob = ((sin((dot(p_9, _e18) + ((t_3 * 0.7) + ph_2.x))) * sin((dot(p_9, _e29) - ((t_3 * 0.45) + ph_2.y)))) + (0.5 * sin((dot(p_9, _e41) + ((t_3 * 1.3) + ph_2.z)))));
    return (push + (0.12 * wob));
}

bool iceOn()
{
    bool local_6 = (bool)0;

    if (HEAT_ON) {
        float _e5 = asfloat(thermal.Load(8388608));
        local_6 = (asuint(_e5) != 0u);
    } else {
        local_6 = false;
    }
    bool _e10 = local_6;
    return _e10;
}

bool pondOn()
{
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;

    if (true) {
        local_7 = POND;
    } else {
        local_7 = false;
    }
    bool _e7 = local_7;
    if (_e7) {
        float _e13 = sim.pond.x;
        local_8 = (_e13 < 1.0);
    } else {
        local_8 = false;
    }
    bool _e17 = local_8;
    if (!(_e17)) {
        const bool _e21 = iceOn();
        local_9 = _e21;
    } else {
        local_9 = true;
    }
    bool _e23 = local_9;
    return _e23;
}

float2 flowWith(float2 open, float3 pd)
{
    float2 v_5 = (float2)0;

    v_5 = open;
    const bool _e3 = pondOn();
    if (_e3) {
        float gl = length(pd.yz);
        float dist = (pd.x / max(gl, 0.0001));
        float2 n_2 = (pd.yz / (max(gl, 0.0001)).xx);
        float calm = smoothstep(0.0, 1.0, dist);
        float2 _e18 = v_5;
        float2 _e19 = v_5;
        v_5 = (_e18 - (n_2 * (max(dot(_e19, n_2), 0.0) * (1.0 - calm))));
        float2 _e28 = v_5;
        v_5 = (_e28 * ((dist > 0.0) ? lerp(0.3, 1.0, calm) : 0.0));
    }
    float2 _e37 = v_5;
    return _e37;
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

uint wrapCell(int x_1, int y)
{
    uint _e5 = sim.grid.x;
    int gw = int(_e5);
    uint _e10 = sim.grid.y;
    int gh = int(_e10);
    uint _e19 = sim.grid.x;
    return ((uint(naga_mod(asint(asuint(naga_mod(y, gh)) + asuint(gh)), gh)) * _e19) + uint(naga_mod(asint(asuint(naga_mod(x_1, gw)) + asuint(gw)), gw)));
}

float blockCell(uint block, int x_2, int y_1)
{
    const uint _e6 = wrapCell(x_2, y_1);
    float _e9 = asfloat(thermal.Load(((block * MAX_CELLS) + _e6)*4));
    return _e9;
}

float3 smoothField(uint block_1, int2 i, float2 t_1)
{
    float v_6[16] = (float[16])0;
    int y_2 = int(0);
    int x_3 = (int)0;

    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            int _e35 = y_2;
            y_2 = asint(asuint(_e35) + asuint(int(1)));
        }
        loop_init_5 = false;
        int _e6 = y_2;
        if ((_e6 < int(4))) {
        } else {
            break;
        }
        {
            x_3 = int(0);
            uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
            bool loop_init_6 = true;
            while(true) {
                if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
                loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
                if (!loop_init_6) {
                    int _e32 = x_3;
                    x_3 = asint(asuint(_e32) + asuint(int(1)));
                }
                loop_init_6 = false;
                int _e11 = x_3;
                if ((_e11 < int(4))) {
                } else {
                    break;
                }
                {
                    int _e14 = y_2;
                    int _e17 = x_3;
                    int _e23 = x_3;
                    int _e28 = y_2;
                    const float _e30 = blockCell(block_1, asint(asuint(asint(asuint(i.x) - asuint(int(1)))) + asuint(_e23)), asint(asuint(asint(asuint(i.y) - asuint(int(1)))) + asuint(_e28)));
                    v_6[min(uint(asint(asuint(asint(asuint(_e14) * asuint(int(4)))) + asuint(_e17))), 15u)] = _e30;
                }
            }
        }
    }
    float _e38 = v_6[5];
    float _e40 = v_6[6];
    float _e44 = v_6[9];
    float _e46 = v_6[10];
    float val = lerp(lerp(_e38, _e40, t_1.x), lerp(_e44, _e46, t_1.x), t_1.y);
    float _e52 = v_6[6];
    float _e54 = v_6[4];
    float _e57 = v_6[7];
    float _e59 = v_6[5];
    float _e64 = v_6[10];
    float _e66 = v_6[8];
    float _e69 = v_6[11];
    float _e71 = v_6[9];
    float gx = (lerp(lerp((_e52 - _e54), (_e57 - _e59), t_1.x), lerp((_e64 - _e66), (_e69 - _e71), t_1.x), t_1.y) * 0.5);
    float _e80 = v_6[9];
    float _e82 = v_6[1];
    float _e85 = v_6[10];
    float _e87 = v_6[2];
    float _e92 = v_6[13];
    float _e94 = v_6[5];
    float _e97 = v_6[14];
    float _e99 = v_6[6];
    float gy = (lerp(lerp((_e80 - _e82), (_e85 - _e87), t_1.x), lerp((_e92 - _e94), (_e97 - _e99), t_1.x), t_1.y) * 0.5);
    return float3(val, gx, gy);
}

float shoreDist(float3 pd_1)
{
    return (pd_1.x / max(length(pd_1.yz), 0.0001));
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float3 pondWith(float2 p_10, float2 open_1)
{
    float3 e = float3(1.0, 0.0, 0.0);
    bool local_10 = (bool)0;

    const bool _e7 = pondOn();
    if (!(_e7)) {
        float3 _e9 = e;
        return _e9;
    }
    float2 u_1 = (p_10 - (0.5).xx);
    int2 i_1 = naga_f2i32(floor(u_1));
    float2 t_4 = (u_1 - floor(u_1));
    if (true) {
        float _e25 = sim.pond.x;
        local_10 = (_e25 < 1.0);
    } else {
        local_10 = false;
    }
    bool _e29 = local_10;
    if (_e29) {
        const float3 _e31 = smoothField(1u, i_1, t_4);
        float _e35 = sim.pond.x;
        e = float3((_e35 - _e31.x), _e31.yz);
        float gl_1 = length(_e31.yz);
        if ((gl_1 > 1e-5)) {
            float _e45 = e.x;
            const float _e49 = edgeSway(p_10, (_e31.yz / (gl_1).xx), open_1);
            e.x = (_e45 + (_e49 * gl_1));
        }
    }
    const bool _e52 = iceOn();
    if (_e52) {
        const float3 _e54 = smoothField(3u, i_1, t_4);
        float3 ice_1 = float3((0.5 - _e54.x), _e54.yz);
        const float _e60 = shoreDist(ice_1);
        float3 _e61 = e;
        const float _e62 = shoreDist(_e61);
        if ((_e60 < _e62)) {
            e = ice_1;
        }
    }
    float3 _e64 = e;
    return _e64;
}

float2 flowAt(float2 p_11)
{
    const float2 _e1 = openFlow(p_11);
    const float3 _e2 = pondWith(p_11, _e1);
    const float2 _e3 = flowWith(_e1, _e2);
    return _e3;
}

float lightAt(float2 p_12)
{
    float _e3 = sim.ambient;
    float _e6 = sim.ambient;
    float2 _e11 = sim.world;
    float _e14 = sim.time;
    float4 _e17[4] = sim.tide;
    float4 _e20 = sim.tidePh;
    const float _e21 = tideAt(p_12, _e11, _e14, _e17, _e20);
    float _e25 = sim.season;
    float _e31 = sim.pond.z;
    float4 _e35 = sim.duck;
    float4 _e38 = sim.duckB;
    float2 _e41 = sim.world;
    const float _e42 = duckShade(p_12, _e35, _e38, _e41);
    const float _e49 = lampLight(p_12, (((_e3 + (((1.0 - _e6) * _e21) * _e25)) * _e31) * (1.0 - (IDLE_DUCK ? 0.0 : _e42))));
    return _e49;
}

float heatCell(int x_4, int y_3)
{
    uint _e5 = sim.grid.x;
    int gw_1 = int(_e5);
    uint _e10 = sim.grid.y;
    int gh_1 = int(_e10);
    uint _e20 = sim.grid.x;
    float _e28 = asfloat(thermal.Load(((uint(naga_mod(asint(asuint(naga_mod(y_3, gh_1)) + asuint(gh_1)), gh_1)) * _e20) + uint(naga_mod(asint(asuint(naga_mod(x_4, gw_1)) + asuint(gw_1)), gw_1)))*4));
    return _e28;
}

float3 heatSample(float2 p_13)
{
    if (false) {
        return float3(16.0, 0.0, 0.0);
    }
    float2 u_2 = (p_13 - (0.5).xx);
    int2 i_2 = naga_f2i32(floor(u_2));
    float2 t_5 = (u_2 - floor(u_2));
    const float _e15 = heatCell(i_2.x, i_2.y);
    const float _e20 = heatCell(asint(asuint(i_2.x) + asuint(int(1))), i_2.y);
    const float _e25 = heatCell(i_2.x, asint(asuint(i_2.y) + asuint(int(1))));
    const float _e32 = heatCell(asint(asuint(i_2.x) + asuint(int(1))), asint(asuint(i_2.y) + asuint(int(1))));
    return float3(lerp(lerp(_e15, _e20, t_5.x), lerp(_e25, _e32, t_5.x), t_5.y), lerp((_e20 - _e15), (_e32 - _e25), t_5.y), lerp((_e25 - _e15), (_e32 - _e20), t_5.x));
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

float rockGrad(float2 c_1, float2 f_2, float2 cells, uint seed, uint salt)
{
    uint2 m = naga_f2u32((c_1 - (cells * floor((c_1 / cells)))));
    const uint _e18 = pcg((((m.x * 7919u) + (m.y * 104729u)) + salt));
    const uint _e20 = pcg((seed ^ _e18));
    float h = (float((_e20 >> 8u)) / 16777216.0);
    return (dot(((float2(h, frac((h * 37.17))) * 2.0) - (1.0).xx), f_2) * 1.3);
}

float rockNoise(float2 p_14, float size, uint seed_1, uint salt_1)
{
    float2 _e8 = sim.world;
    float2 cells_1 = max((1.0).xx, round((_e8 / (size).xx)));
    float2 _e15 = sim.world;
    float2 q_1 = ((p_14 / _e15) * cells_1);
    float2 c_4 = floor(q_1);
    float2 f_3 = (q_1 - c_4);
    float2 w_3 = (((f_3 * f_3) * f_3) * ((f_3 * ((f_3 * 6.0) - (15.0).xx)) + (10.0).xx));
    const float _e32 = rockGrad(c_4, f_3, cells_1, seed_1, salt_1);
    const float _e41 = rockGrad((c_4 + float2(1.0, 0.0)), (f_3 - float2(1.0, 0.0)), cells_1, seed_1, salt_1);
    const float _e52 = rockGrad((c_4 + float2(0.0, 1.0)), (f_3 - float2(0.0, 1.0)), cells_1, seed_1, salt_1);
    const float _e61 = rockGrad((c_4 + float2(1.0, 1.0)), (f_3 - float2(1.0, 1.0)), cells_1, seed_1, salt_1);
    float n_3 = lerp(lerp(_e32, _e41, w_3.x), lerp(_e52, _e61, w_3.x), w_3.y);
    return clamp((0.5 + (0.9 * n_3)), 0.0, 1.0);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

bool2 heatStep(uint c_2)
{
    float ice = (float)0;
    float night = 0.0;
    bool local_11 = (bool)0;
    float t_2 = (float)0;
    bool local_12 = (bool)0;
    bool seeded = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;

    uint _e4 = sim.grid.x;
    int x_7 = int(naga_mod(c_2, _e4));
    uint _e10 = sim.grid.x;
    int y_5 = int(naga_div(c_2, _e10));
    float2 center_ = (float2(float(x_7), float(y_5)) + (0.5).xx);
    const float _e19 = heatCell(x_7, y_5);
    const float2 _e20 = flowAt(center_);
    float _e23 = sim.dt;
    const float3 _e26 = heatSample((center_ - (_e20 * _e23)));
    float carried = _e26.x;
    const float _e30 = heatCell(asint(asuint(x_7) + asuint(int(1))), y_5);
    const float _e33 = heatCell(asint(asuint(x_7) - asuint(int(1))), y_5);
    const float _e36 = heatCell(x_7, asint(asuint(y_5) + asuint(int(1))));
    const float _e39 = heatCell(x_7, asint(asuint(y_5) - asuint(int(1))));
    float lap = ((((_e30 + _e33) + _e36) + _e39) - (4.0 * _e19));
    uint stones = asuint(stoneCells.Load(c_2*4));
    float mass = (1.0 + (0.15 * ((float((stones & 65535u)) / 64.0) + float((stones >> 16u)))));
    const float _e62 = lightAt(center_);
    float4 st = sim.hand.stage;
    const float2 _e68 = handD(center_, st.xy);
    const float _e70 = disc(_e68, st.z);
    float _e75 = sim.tbg;
    float stage = ((st.w != 0.0) ? ((0.8 * _e70) * (lerp(_e75, ((st.w > 0.0) ? 115.0 : -20.0), abs(st.w)) - carried)) : 0.0);
    float _e96 = asfloat(thermal.Load((1572864u + c_2)*4));
    ice = _e96;
    float _e103 = sim.weather.w;
    if ((_e103 > 0.0)) {
        float _e110 = asfloat(thermal.Load((1048576u + c_2)*4));
        float _e114 = sim.weather.y;
        float o = (_e110 - _e114);
        if (!((o < 0.0))) {
            float _e121 = ice;
            local_11 = (_e121 > 0.0);
        } else {
            local_11 = true;
        }
        bool _e125 = local_11;
        if (_e125) {
            float _e129 = sim.weather.w;
            night = ((0.3 * _e129) * (((4.0 * o) + ((o < 0.0) ? -1.5 : 1.5)) - carried));
        }
    }
    const uint _e143 = heatAccAt();
    uint _e147; ledger.InterlockedExchange((_e143 + c_2)*4, 0u, _e147);
    float _e154 = night;
    float _e158 = sim.dt;
    float q_2 = ((float(_e147) / 1048576.0) + ((((0.04 * _e62) + stage) + _e154) * _e158));
    float _e165 = sim.dt;
    float _e170 = sim.tbg;
    float _e176 = sim.dt;
    t_2 = ((carried + ((0.25 * lap) * _e165)) + ((q_2 - ((0.033 * (carried - _e170)) * _e176)) / mass));
    float _e182 = ice;
    if (!((_e182 > 0.0))) {
        local_12 = (stones != 0u);
    } else {
        local_12 = true;
    }
    bool _e191 = local_12;
    seeded = _e191;
    float _e193 = t_2;
    if ((_e193 < 0.0)) {
        bool _e198 = seeded;
        local_13 = !(_e198);
    } else {
        local_13 = false;
    }
    bool _e201 = local_13;
    if (_e201) {
        const uint _e206 = wrapCell(asint(asuint(x_7) + asuint(int(1))), y_5);
        float _e209 = asfloat(thermal.Load((1572864u + _e206)*4));
        const uint _e214 = wrapCell(asint(asuint(x_7) - asuint(int(1))), y_5);
        float _e217 = asfloat(thermal.Load((1572864u + _e214)*4));
        const uint _e223 = wrapCell(x_7, asint(asuint(y_5) + asuint(int(1))));
        float _e226 = asfloat(thermal.Load((1572864u + _e223)*4));
        const uint _e231 = wrapCell(x_7, asint(asuint(y_5) - asuint(int(1))));
        float _e234 = asfloat(thermal.Load((1572864u + _e231)*4));
        if (!((max(max(_e209, _e217), max(_e226, _e234)) >= 0.1))) {
            float _e242 = t_2;
            float _e247 = sim.rock.z;
            const float _e250 = rockNoise(center_, 7.0, naga_f2u32(_e247), 31u);
            local_14 = (_e242 < -(lerp(0.2, 1.0, _e250)));
        } else {
            local_14 = true;
        }
        bool _e257 = local_14;
        seeded = _e257;
    }
    float _e258 = t_2;
    if ((_e258 < 0.0)) {
        float _e263 = ice;
        local_15 = (_e263 < 1.0);
    } else {
        local_15 = false;
    }
    bool _e267 = local_15;
    if (_e267) {
        bool _e270 = seeded;
        local_16 = _e270;
    } else {
        local_16 = false;
    }
    bool _e272 = local_16;
    if (_e272) {
        float _e273 = ice;
        float _e276 = t_2;
        float d_4 = min((1.0 - _e273), ((-(_e276) * mass) / 8.0));
        float _e282 = ice;
        float _e284 = ice;
        ice = ((d_4 >= (1.0 - _e284)) ? 1.0 : (_e282 + d_4));
        float _e290 = t_2;
        t_2 = (_e290 + ((d_4 * 8.0) / mass));
    } else {
        float _e295 = t_2;
        if ((_e295 > 0.0)) {
            float _e300 = ice;
            local_17 = (_e300 > 0.0);
        } else {
            local_17 = false;
        }
        bool _e304 = local_17;
        if (_e304) {
            float _e305 = ice;
            float _e306 = t_2;
            float d_5 = min(_e305, ((_e306 * mass) / 8.0));
            float _e311 = ice;
            float _e313 = ice;
            ice = ((d_5 >= _e313) ? 0.0 : (_e311 - d_5));
            float _e317 = t_2;
            t_2 = (_e317 - ((d_5 * 8.0) / mass));
        }
    }
    float _e324 = t_2;
    heatNext.Store(c_2*4, asuint(min(_e324, 100.0)));
    float _e331 = ice;
    heatNext.Store((MAX_CELLS + c_2)*4, asuint(_e331));
    float slope = (0.5 * length(float2((_e30 - _e33), (_e36 - _e39))));
    float _e338 = ice;
    float _e341 = t_2;
    float _e349 = sim.tbg;
    return bool2((_e338 > 0.0), (((_e341 + (1.75 * slope)) + 1.0) > max(42.0, (_e349 + 5.0))));
}

[numthreads(64, 1, 1)]
void heatMain(uint3 gid : SV_DispatchThreadID, uint li : SV_GroupIndex)
{
    if (li == 0) {
        iceCells = (uint)0;
    }
    if (li == 0) {
        hotCells = (uint)0;
    }
    [loop]
    for (uint zero_flat_index = li; zero_flat_index < 64u; zero_flat_index += 64u) {
        uint zero_index = zero_flat_index;
        heatTileBits[zero_index] = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    bool local = (bool)0;
    bool local_1 = (bool)0;

    uint _e6 = sim.grid.x;
    uint _e10 = sim.grid.y;
    if ((gid.x < (_e6 * _e10))) {
        const bool2 _e14 = heatStep(gid.x);
        uint _e19 = sim.grid.x;
        uint _e26 = sim.grid.x;
        uint2 _e37 = sim.grid;
        uint2 t_6 = min(naga_f2u32((((float2(float(naga_mod(gid.x, _e19)), float(naga_div(gid.x, _e26))) + (0.5).xx) * 32.0) / float2(_e37))), (31u).xx);
        if (_e14.x) {
            uint _e47; InterlockedAdd(iceCells, 1u, _e47);
            uint _e54; InterlockedOr(heatTileBits[min(uint(t_6.y), 63u)], (1u << t_6.x), _e54);
        }
        if (_e14.y) {
            uint _e58; InterlockedAdd(hotCells, 1u, _e58);
            uint _e67; InterlockedOr(heatTileBits[min(uint((32u + t_6.y)), 63u)], (1u << t_6.x), _e67);
        }
    }
    GroupMemoryBarrierWithGroupSync();
    uint n_4; InterlockedOr(iceCells, 0, n_4);
    if ((li == 0u)) {
        local = (n_4 > 0u);
    } else {
        local = false;
    }
    bool _e77 = local;
    if (_e77) {
        const uint _e79 = heatAccAt();
        uint _e83; ledger.InterlockedAdd((_e79 + 1048576u)*4, n_4, _e83);
    }
    uint hot; InterlockedOr(hotCells, 0, hot);
    if ((li == 0u)) {
        local_1 = (hot > 0u);
    } else {
        local_1 = false;
    }
    bool _e93 = local_1;
    if (_e93) {
        const uint _e95 = heatAccAt();
        uint _e101; ledger.InterlockedAdd(((_e95 + 1048576u) + 1u)*4, hot, _e101);
    }
    uint bits; InterlockedOr(heatTileBits[min(uint(li), 63u)], 0, bits);
    if ((bits != 0u)) {
        const uint _e108 = heatAccAt();
        uint _e115; ledger.InterlockedOr((((_e108 + 1048576u) + 4u) + li)*4, bits, _e115);
        return;
    } else {
        return;
    }
}
