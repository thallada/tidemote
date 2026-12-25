struct Post {
    float2 res;
    float bloom;
    float specks;
    float time;
    float season;
    float tideVis;
    float ppu;
    float2 cam;
    float2 world;
    float simTime;
    float ambient;
    float optics;
    float heatVis;
    float4 tide[4];
    float4 tidePh;
    float4 waves[4];
    float4 heat;
    float4 pond;
    float4 weather;
    float4 duck;
    float4 duckB;
    float4 drops[4];
    float4 parch;
    float4 seaHead;
    float4 seaC[2];
    float4 seaLook;
    float4 seaDepth;
    float4 lamp;
    float4 lens;
    float4 tool;
    float4 toolB;
    float4 look[4];
    float4 murk;
    float4 murkB;
    float4 edgePh;
    float4 focus;
    float4 display;
};

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);

cbuffer post : register(b2) { Post post; }
ByteAddressBuffer heatField : register(t11);
RWByteAddressBuffer compArgs : register(u20);
ByteAddressBuffer heatTiles : register(t27);

bool hotAny()
{
    float _e2 = asfloat(heatField.Load(8388612));
    return (asuint(_e2) != 0u);
}

bool iceShownAny()
{
    float _e2 = asfloat(heatField.Load(10485776));
    return (asuint(_e2) != 0u);
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

[numthreads(1, 1, 1)]
void compPick()
{
    uint cols = 4294967295u;
    int t = (int)0;
    uint ice = 0u;
    uint hot = 0u;
    int r = int(0);
    uint marked = 0u;
    uint w = 0u;
    uint pick = 1u;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    uint k = 0u;
    bool local_4 = (bool)0;

    float2 _e2 = post.res;
    float _e7 = post.ppu;
    float2 half_ = (((_e2 * 0.5) / (max(_e7, 1e-6)).xx) + (3.0).xx);
    float2 _e17 = post.cam;
    float2 _e23 = post.world;
    int2 t0_ = naga_f2i32(floor((((_e17 - half_) * 32.0) / _e23)));
    float2 _e29 = post.cam;
    float2 _e35 = post.world;
    int2 t1_ = naga_f2i32(floor((((_e29 + half_) * 32.0) / _e35)));
    if ((asint(asuint(t1_.x) - asuint(t0_.x)) < int(31))) {
        cols = 0u;
        t = t0_.x;
        uint2 loop_bound = uint2(4294967295u, 4294967295u);
        bool loop_init = true;
        while(true) {
            if (all(loop_bound == uint2(0u, 0u))) { break; }
            loop_bound -= uint2(loop_bound.y == 0u, 1u);
            if (!loop_init) {
                int _e65 = t;
                t = asint(asuint(_e65) + asuint(int(1)));
            }
            loop_init = false;
            int _e49 = t;
            if ((_e49 <= t1_.x)) {
            } else {
                break;
            }
            {
                uint _e52 = cols;
                int _e54 = t;
                cols = (_e52 | (1u << uint(naga_mod(asint(asuint(naga_mod(_e54, int(32))) + asuint(int(32))), int(32)))));
            }
        }
    }
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            int _e107 = r;
            r = asint(asuint(_e107) + asuint(int(1)));
        }
        loop_init_1 = false;
        int _e73 = r;
        if ((_e73 <= min(asint(asuint(t1_.y) - asuint(t0_.y)), int(31)))) {
        } else {
            break;
        }
        {
            int _e81 = r;
            uint w_1 = uint(naga_mod(asint(asuint(naga_mod(asint(asuint(t0_.y) + asuint(_e81)), int(32))) + asuint(int(32))), int(32)));
            uint _e90 = ice;
            uint _e93 = asuint(heatTiles.Load(w_1*4));
            uint _e94 = cols;
            ice = (_e90 | (_e93 & _e94));
            uint _e97 = hot;
            uint _e102 = asuint(heatTiles.Load((32u + w_1)*4));
            uint _e103 = cols;
            hot = (_e97 | (_e102 & _e103));
        }
    }
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e123 = w;
            w = (_e123 + 1u);
        }
        loop_init_2 = false;
        uint _e113 = w;
        if ((_e113 < 64u)) {
        } else {
            break;
        }
        {
            uint _e116 = marked;
            uint _e118 = w;
            uint _e120 = asuint(heatTiles.Load(_e118*4));
            marked = (_e116 | _e120);
        }
    }
    uint _e127 = marked;
    if ((_e127 == 0u)) {
        const bool _e132 = iceShownAny();
        if (!(_e132)) {
            const bool _e136 = hotAny();
            local_1 = _e136;
        } else {
            local_1 = true;
        }
        bool _e138 = local_1;
        local = _e138;
    } else {
        local = false;
    }
    bool _e140 = local;
    if (!(_e140)) {
        uint _e144 = ice;
        if ((_e144 != 0u)) {
            uint _e149 = hot;
            local_3 = (_e149 != 0u);
        } else {
            local_3 = false;
        }
        bool _e153 = local_3;
        local_2 = _e153;
    } else {
        local_2 = true;
    }
    bool _e155 = local_2;
    if (_e155) {
        pick = 0u;
    } else {
        uint _e157 = ice;
        if ((_e157 != 0u)) {
            pick = 2u;
        } else {
            uint _e161 = hot;
            if ((_e161 != 0u)) {
                pick = 3u;
            }
        }
    }
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e221 = k;
            k = (_e221 + 1u);
        }
        loop_init_3 = false;
        uint _e167 = k;
        if ((_e167 < 5u)) {
        } else {
            break;
        }
        {
            uint _e172 = k;
            uint _e177 = k;
            uint _e178 = pick;
            uint _e180 = pick;
            if (!((_e180 == 0u))) {
                uint _e186 = pick;
                local_4 = (_e186 == 2u);
            } else {
                local_4 = true;
            }
            bool _e190 = local_4;
            uint _e191 = k;
            compArgs.Store((4u * _e172)*4, asuint((((_e191 == 4u) ? _e190 : (_e177 == _e178)) ? 3u : 0u)));
            uint _e198 = k;
            compArgs.Store(((4u * _e198) + 1u)*4, asuint(1u));
            uint _e206 = k;
            compArgs.Store(((4u * _e206) + 2u)*4, asuint(0u));
            uint _e214 = k;
            compArgs.Store(((4u * _e214) + 3u)*4, asuint(0u));
        }
    }
    return;
}
