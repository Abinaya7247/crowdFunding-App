import React, { useEffect, useState, useCallback } from 'react';
import './App.css';
import { ethers } from 'ethers';
import CrowdFunding from './CrowdFunding.json';

function App() {
    const [campaigns, setCampaigns] = useState([]);
    const [donationAmount, setDonationAmount] = useState({});
    const contractAddress = "0xC2Bf68dfd677E14Ccc77742dA664015C0e78D13d"; // Your Sepolia contract address

    // ✅ Ensure Sepolia Network
    const ensureSepoliaNetwork = async () => {
        const { ethereum } = window;
        if (!ethereum) {
            alert("MetaMask not found. Please install it.");
            return false;
        }

        const sepoliaChainId = "0xaa36a7"; // Sepolia (11155111)
        const currentChainId = await ethereum.request({ method: "eth_chainId" });

        if (currentChainId !== sepoliaChainId) {
            try {
                await ethereum.request({
                    method: "wallet_switchEthereumChain",
                    params: [{ chainId: sepoliaChainId }],
                });
                console.log("✅ Switched to Sepolia");
            } catch (switchError) {
                if (switchError.code === 4902) {
                    try {
                        await ethereum.request({
                            method: "wallet_addEthereumChain",
                            params: [
                                {
                                    chainId: sepoliaChainId,
                                    chainName: "Sepolia Test Network",
                                    nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
                                    rpcUrls: ["https://rpc.sepolia.org/"],
                                    blockExplorerUrls: ["https://sepolia.etherscan.io/"],
                                },
                            ],
                        });
                    } catch (addError) {
                        console.error("Error adding Sepolia:", addError);
                        alert("Please add Sepolia manually in MetaMask.");
                        return false;
                    }
                } else {
                    console.error("Network switch failed:", switchError);
                    alert("Failed to switch MetaMask to Sepolia.");
                    return false;
                }
            }
        }
        return true;
    };

    // ✅ Fetch campaigns
    const fetchCampaigns = useCallback(async () => {
        try {
            const { ethereum } = window;
            if (!ethereum) {
                alert("Please install MetaMask!");
                return;
            }

            const networkOk = await ensureSepoliaNetwork();
            if (!networkOk) return;

            const provider = new ethers.providers.Web3Provider(ethereum);
            await provider.send("eth_requestAccounts", []);
            const signer = provider.getSigner();
            const contract = new ethers.Contract(contractAddress, CrowdFunding.abi, signer);

            const rawCampaigns = await contract.getCampaigns();
            console.log("Raw campaigns:", rawCampaigns);
            setCampaigns(rawCampaigns);
        } catch (error) {
            console.error("Error fetching campaigns:", error);
            alert("Failed to fetch campaigns. Check console for details.");
        }
    }, [contractAddress]);

    useEffect(() => {
        fetchCampaigns();
    }, [fetchCampaigns]);

    // ✅ Create Campaign
    const handleCreateCampaign = async (event) => {
        event.preventDefault();
        const title = event.target.title.value.trim();
        const description = event.target.description.value.trim();
        const targetInput = event.target.target.value;
        const deadlineInput = event.target.deadline.value;

        if (!title || !description || !targetInput || !deadlineInput) {
            alert("All fields are required!");
            return;
        }

        const target = ethers.utils.parseEther(targetInput.toString());
        // Append ":00" to include seconds
        const deadline = Math.floor(new Date(deadlineInput + ":00").getTime() / 1000);
        const now = Math.floor(Date.now() / 1000);


        if (target.lte(0)) {
            alert("Target must be greater than 0 ETH");
            return;
        }
        if (deadline <= now + 10) { // require at least 1 minute in future
            alert("Deadline must be at least 10 s in the future");
            return;
        }

        try {
            const { ethereum } = window;
            if (!ethereum) return alert("MetaMask not found!");

            const networkOk = await ensureSepoliaNetwork();
            if (!networkOk) return;

            const provider = new ethers.providers.Web3Provider(ethereum);
            await provider.send("eth_requestAccounts", []);
            const signer = provider.getSigner();
            const contract = new ethers.Contract(contractAddress, CrowdFunding.abi, signer);

            const tx = await contract.createCampaign(title, description, target, deadline);
            console.log("Transaction hash:", tx.hash);
            await tx.wait();
            fetchCampaigns();
            alert("🎉 Campaign created successfully!");
            event.target.reset();
        } catch (error) {
            console.error("Error creating campaign:", error);
            alert(error?.data?.message || error?.message || "Failed to create campaign.");
        }
    };

    // ✅ Donate to Campaign
    const handleDonate = async (index) => {
        const amount = donationAmount[index];
        if (!amount || parseFloat(amount) <= 0) {
            alert("Enter a valid donation amount");
            return;
        }

        try {
            const { ethereum } = window;
            if (!ethereum) return alert("MetaMask not found!");

            const networkOk = await ensureSepoliaNetwork();
            if (!networkOk) return;

            const provider = new ethers.providers.Web3Provider(ethereum);
            await provider.send("eth_requestAccounts", []);
            const signer = provider.getSigner();
            const contract = new ethers.Contract(contractAddress, CrowdFunding.abi, signer);

            const tx = await contract.donateToCampaign(index, { value: ethers.utils.parseEther(amount.toString()) });
            console.log("Donation tx hash:", tx.hash);
            await tx.wait();
            fetchCampaigns();
            alert("💰 Donation successful!");
            setDonationAmount({ ...donationAmount, [index]: "" });
        } catch (error) {
            console.error("Error donating:", error);
            alert(error?.data?.message || error?.message || "Donation failed.");
        }
    };

    // ✅ Check Refunds
    const handleCheckRefunds = async (index) => {
        try {
            const { ethereum } = window;
            if (!ethereum) return alert("MetaMask not found!");

            const networkOk = await ensureSepoliaNetwork();
            if (!networkOk) return;

            const provider = new ethers.providers.Web3Provider(ethereum);
            await provider.send("eth_requestAccounts", []);
            const signer = provider.getSigner();
            const contract = new ethers.Contract(contractAddress, CrowdFunding.abi, signer);

            const tx = await contract.checkRefunds(index);
            console.log("Refund tx hash:", tx.hash);
            await tx.wait();
            fetchCampaigns();
            alert('Refunds processed for campaign ${index}');
        } catch (error) {
            console.error("Error processing refunds:", error);
            alert(error?.data?.message || error?.message || "Refund failed.");
        }
    };

    return (
        <div className="App">
            <h1>💡 CrowdFunding DApp (Sepolia)</h1>

            <form onSubmit={handleCreateCampaign}>
                <input type="text" name="title" placeholder="Campaign Title" required />
                <textarea name="description" placeholder="Description" required />
                <input type="number" name="target" placeholder="Target Amount (ETH)" step="0.001" required />
                <input type="datetime-local" name="deadline" required />
                <button type="submit">Create Campaign</button>
            </form>

            <div>
                <h2>Active Campaigns</h2>
                {campaigns.length === 0 ? (
                    <p className="no-campaigns">No campaigns available.</p>
                ) : (
                    campaigns.map((campaign, index) => (
                        <div key={index} className="campaign-card">
                            <h3>{campaign.title}</h3>
                            <p>{campaign.description}</p>
                            <div className="campaign-details">
                                <p>Amount Collected: {ethers.utils.formatEther(campaign.amountCollected)} ETH</p>
                                <p>Target: {ethers.utils.formatEther(campaign.target)} ETH</p>
                                <p>Deadline: {new Date(campaign.deadline * 1000).toLocaleString()}</p>
                            </div>
                            <input
                                type="number"
                                placeholder="Donation Amount (ETH)"
                                step="0.001"
                                value={donationAmount[index] || ""}
                                onChange={(e) => setDonationAmount({ ...donationAmount, [index]: e.target.value })}
                            />
                            <button onClick={() => handleDonate(index)}>Donate</button>
                            <button onClick={() => handleCheckRefunds(index)}>Check Refunds</button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

export default App;