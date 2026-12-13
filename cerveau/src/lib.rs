#![cfg(target_arch = "wasm32")]

mod ai;
mod econ;
mod engine;
mod session;

use std::cell::RefCell;

thread_local! {
    static SESSION: RefCell<session::Session> = RefCell::new(session::Session::new(1));
    static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static OUTPUT: RefCell<String> = const { RefCell::new(String::new()) };
}

// The worker writes to this buffer before calling run. It copies the response
// immediately, before making another call that could resize either buffer.
#[no_mangle]
pub extern "C" fn reserve_input(len: usize) -> *mut u8 {
    INPUT.with_borrow_mut(|input| {
        input.resize(len, 0);
        input.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn run() -> *const u8 {
    let reply = INPUT.with_borrow(|input| {
        let line = std::str::from_utf8(input).expect("UTF-8");
        SESSION.with_borrow_mut(|session| session.command(line))
    });
    OUTPUT.with_borrow_mut(|output| {
        *output = reply;
        output.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn output_len() -> usize {
    OUTPUT.with_borrow(String::len)
}
