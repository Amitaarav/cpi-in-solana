import { Keypair, LAMPORTS_PER_SOL, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
import { test, expect } from "bun:test"
import { address, lamports } from "@solana/kit";
import { LiteSVM, SimulatedTransactionInfo } from "litesvm"

test("create account", async() => {
    // 1. create local solana runtime
    const svm = new LiteSVM(); 

    // 2. Load our compiled solana Rust program .so file
    const programId = Keypair.generate().publicKey; // Keypair vs new Keypair

    const programIdAddress = address(programId.toBase58()); // solana kit address binds with type

    svm.addProgramFromFile(programIdAddress, "./double_contract.so");

    // 3. create a payer account
    const payer = Keypair.generate();

    // 4. airdrop payer
    svm.airdrop(address(payer.publicKey.toBase58()), lamports(BigInt(LAMPORTS_PER_SOL)));

    // create a data account and this account will store our counter

    const dataAccount = Keypair.generate();

    // Rent exempt balance
    // Our struct:
    // struct OnChainData {
    //     count: u32
    // }
    // size = 4 bytes

    const rentExemptLamports = svm.minimumBalanceForRentExemption(4n);

    // create account instruction
    const createAccountTx = 
        SystemProgram.createAccount({
                // payer
                fromPubkey: payer.publicKey,

                // account being created
                newAccountPubkey: dataAccount.publicKey,
                
                // Initial balance
                lamports: Number(rentExemptLamports),

                // Space 4 bytes
                space: 4,

                // owner of account : our double contract rust program
                programId: programId
        })  
    
    // build transaction
    const tx = new Transaction();

    tx.add(createAccountTx);

    // recent blockhash - solana requires every transaction
    tx.recentBlockhash = svm.latestBlockhash();

    // Fee payer
    tx.feePayer = payer.publicKey;

    // sign transaction
    // createAccount requires both signations: payer and newAccount
    tx.sign(
        payer,
        dataAccount
    );

    // serialize transaction
    const serializeTx = tx.serialize();

    console.log("Serialize transation: ", serializeTx);

    console.log(require("litesvm/package.json").version);
    // execute the transaction
    svm.sendTransaction(serializeTx);

    const balance = svm.getBalance(
        address(dataAccount.publicKey.toBase58())
    );

    expect(balance).toBe(lamports(rentExemptLamports));

    const ix2 = new TransactionInstruction({
        keys: [
            {
                pubkey: dataAccount.publicKey,
                isSigner: false,
                isWritable: true,
            }
        ],
        programId: programId,
        data: Buffer.from("")
    })

        // build transaction
    const tx2 = new Transaction();

    // recent blockhash - solana requires every transaction
    tx2.recentBlockhash = svm.latestBlockhash();

    // Fee payer
    tx2.feePayer = payer.publicKey;

    tx2.add(ix2);

    // sign transaction
    // createAccount requires both signations: payer and newAccount
    tx2.sign(
        payer
    );

    svm.sendTransaction(tx2);

    const newDataAccount = svm.getAccount(address(dataAccount.publicKey.toBase58()));
    console.log("New Data Account", newDataAccount)
})