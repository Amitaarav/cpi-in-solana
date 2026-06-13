use solana_program::{account_info::AccountInfo, pubkey::Pubkey};

entrypoint!(process_instruction);

pub fn process_instruction(
    publicKey: &Pubkey,
    accounts: [&AccountInfo],
    instruction_data:&[u8]
)->ProgramResult{
    
}