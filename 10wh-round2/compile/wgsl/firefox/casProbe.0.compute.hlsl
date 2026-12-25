struct _atomic_compare_exchange_result_Uint_4_ {
    uint old_value;
    bool exchanged;
};

RWByteAddressBuffer w : register(u0);

[numthreads(1, 1, 1)]
void main()
{
    _atomic_compare_exchange_result_Uint_4_ _e4; w.InterlockedCompareExchange(0, 0u, 1u, _e4.old_value);
    _e4.exchanged = (_e4.old_value == 0u);
    if (_e4.exchanged) {
        uint _e9; w.InterlockedAdd(4, 1u, _e9);
        return;
    } else {
        return;
    }
}
