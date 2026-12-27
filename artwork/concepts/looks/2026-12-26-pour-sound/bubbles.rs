// Only the sample loop crosses into Wasm. JavaScript supplies identical seeded
// parameters and copies the final samples into an AudioBuffer for normalization.
use std::cell::RefCell;
use std::f64::consts::TAU;

thread_local! {
    static MIX: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn reset(n: usize) {
    MIX.with_borrow_mut(|data| {
        data.clear();
        data.resize(n, 0.0);
    });
}

// Read only after the final bubble, before resetting the vector.
#[no_mangle]
pub extern "C" fn output() -> *const f32 {
    MIX.with_borrow(|data| data.as_ptr())
}

#[no_mangle]
pub extern "C" fn bubble(
    rate: f64,
    pitch: f64,
    damping: f64,
    rise: f64,
    level: f64,
    start: usize,
    length: usize,
    wrap: bool,
    rotate: bool,
) {
    MIX.with_borrow_mut(|data| {
        let n = data.len();
        if !rotate {
            let mut phase = 0.0;
            for i in 0..length {
                let at = start + i;
                if !wrap && at >= n {
                    break;
                }
                let t = i as f64 / rate;
                phase += TAU * pitch * (1.0 + rise * t) / rate;
                let sample = level * phase.sin() * (-damping * t).exp() * (i as f64 / 10.0).min(1.0);
                let cell = &mut data[at % n];
                *cell = (*cell as f64 + sample) as f32;
            }
            return;
        }
        let step = TAU * pitch / rate;
        let (mut ds, mut dc) = step.sin_cos();
        let (rs, rc) = (step * rise / rate).sin_cos();
        let (mut s, mut c) = (0.0, 1.0);
        let mut gain = level;
        let decay = (-damping / rate).exp();
        let mut at = start;
        for i in 0..length {
            if at == n {
                if !wrap {
                    break;
                }
                at = 0;
            }
            (s, c) = (s * dc + c * ds, c * dc - s * ds);
            (ds, dc) = (ds * rc + dc * rs, dc * rc - ds * rs);
            let sample = gain * s * (i as f64 / 10.0).min(1.0);
            data[at] = (data[at] as f64 + sample) as f32;
            at += 1;
            gain *= decay;
        }
    })
}
