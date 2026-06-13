import { test, expect } from "bun:test"
import { LiteSVM } from "litesvm";
import {
    Keypair,
    LAMPORTS_PER_SOL,
    TransactionInstruction
} from "@solana/web3.js";
import { address, lamports } from "@solana/kit"
import {
    createTransactionMessage,
    appendTransactionMessageInstructions,
    setTransactionMessageFeePayerSigner,
    setTransactionMessageLifetimeUsingBlockhash,
    signTransactionMessageWithSigners,
    createSignerFromKeyPair
} from "@solana/kit";

import { fromLegacyKeypair } from "@solana/compat";

import {
    getCreateAccountInstruction
} from "@solana-program/system";

test("one transfer", async() => {

    // create litesvm simulator
    const svm = new LiteSVM();

    // load program 
    const contractPubkey = Keypair.generate(); // where contract will be deployed

    // loading our contract to the local svm
    svm.addProgramFromFile(address(contractPubkey.publicKey.toBase58()), 
    "./double_contract.so");

    // create payer account
    const payerKeypair = new Keypair();
    const payerCryptoKeypair = await fromLegacyKeypair(payerKeypair);
    const payer = await createSignerFromKeyPair(payerCryptoKeypair);

    // airdrop sol to payer
    svm.airdrop(
        address(payerKeypair.publicKey.toBase58()), 
        lamports(BigInt(LAMPORTS_PER_SOL))
    );

    // receiver
    // const receiver = address(Keypair.generate().publicKey.toBase58());

    // data account
    const dataAccountKeypair = new Keypair();
    const dataAccountCrypto = await fromLegacyKeypair(dataAccountKeypair);
    const dataAccount = await createSignerFromKeyPair(dataAccountCrypto);

    // const blockhash = svm.latestBlockhash(); // it only returns Blockhash
    const latestBlockhash = {
        blockhash: svm.latestBlockhash(),
        lastValidBlockHeight: 0n
    }

    // const transferLamports = 1_000_000n;

    // create tranfer instruction
    // const ixs = [
    //     // SystemProgram.transfer({
    //     //     fromPubkey: payerKeypair.publicKey,
    //     //     toPubkey: receiver,
    //     //     lamports: transferLamports,
    //     // }),

    //     getTransferSolInstruction({
    //         source: payer,
    //         destination: receiver,
    //         amount: lamports(transferLamports)
    //     })
    // ];

    const lamportForAccount = svm.minimumBalanceForRentExemption(BigInt(4));

    const createAccountTransaction = [
        getCreateAccountInstruction({
            payer,
            newAccount: dataAccount,
            lamports: Number(lamportForAccount),
            space: 4n,
            programAddress: address(contractPubkey.publicKey.toBase58())
        })
    ]

    const txMessage = createTransactionMessage({
        version: 0
    });

    const txWithFeePayer = setTransactionMessageFeePayerSigner(
        payer,
        txMessage
    )

    const txWithLifetime = setTransactionMessageLifetimeUsingBlockhash(
        latestBlockhash,
        txWithFeePayer
    )

    const txWithInstructions = appendTransactionMessageInstructions(
        createAccountTransaction,
        txWithLifetime
    )

    const signedTx = await signTransactionMessageWithSigners(
        txWithInstructions
    )

    svm.sendTransaction(signedTx);

    const balanceAfter = svm.getBalance(address(dataAccount.address));

    expect(balanceAfter).toBe(lamports(lamportForAccount));

    async function doubleIt(){
        const doubleInstruction = new TransactionInstruction({
                keys: [
                    {
                        pubkey: dataAccountKeypair.publicKey,
                        isSigner: false,
                        isWritable: true,
                    }
                ],
                programId: contractPubkey.publicKey,
                data: Buffer.alloc(0)
            });

        const txMessage2 = createTransactionMessage({
            version: 0
        });

        const txWithFeePayer2 = setTransactionMessageFeePayerSigner(
            payer,
            txMessage2
        )

        const latestBlockhash2 = {
            blockhash: svm.latestBlockhash(),
            lastValidBlockHeight: 0n
        }

        const txWithLifetime2 = setTransactionMessageLifetimeUsingBlockhash(
            latestBlockhash2,
            txWithFeePayer2
        )

        const txWithInstructions2 = appendTransactionMessageInstructions(
            [doubleInstruction],
            txWithLifetime2
        )

        const signedTx2 = await signTransactionMessageWithSigners(
            txWithInstructions2
        )

        svm.sendTransaction(signedTx2);

        svm.expireBlockhash();
    }

    doubleIt()
    doubleIt()
    doubleIt()
    doubleIt()

    const newDataAccount = svm.getAccount(dataAccount.address);

    console.log("New data account: ", newDataAccount)

    console.log("dataAccount: ", dataAccount)

    // const data = new Uint8Array([0, 0, 0, 6]);

    // console.log("data : ", data[3]);

    // expect(newDataAccount.address)


    // console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(svm)));

    console.dir(newDataAccount, { depth: null});

    if(!newDataAccount.exists){
        throw new Error("Account not found");
    }

    const count = newDataAccount.data[0]

    console.log("count : ", count);
    
});