
document.addEventListener("DOMContentLoaded", async function () {

    // The static renderer fetches the JSON snapshot before this code queries .node elements.
    if (window.clusterDemoReady) {
        try { await window.clusterDemoReady; }
        catch (error) { return; }
    }

    const partitionSelect = document.getElementById("partition");
    const usernameInput = document.getElementById("username");
    const showMatchingNodes = document.getElementById("show-matching-nodes");
    const hideFullyUtilized = document.getElementById("hide-fully-utilized");
    const hideUnavailableNodes = document.getElementById("hide-unavailable-nodes");

    const nodeModal = document.getElementById("node-modal");
    const modalNodeName = document.getElementById("modal-node-name");
    const modalNodeDetails = document.getElementById("modal-node-details");
    const modalClose = document.getElementById("modal-close");

    const nodes = document.querySelectorAll(".node");
    const sections = document.querySelectorAll(".node-section");

    // Escape data-derived strings before inserting them into the modal's HTML template.
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>\"']/g, character => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;",
            '\"': "&quot;", "'": "&#39;"
        })[character]);
    }

    // ---- Node details modal ----

    function openNodeModal(node) {

        const nodeName = node.dataset.nodeName;
        modalNodeName.textContent = nodeName;

        const state = node.dataset.nodeState;
        const type = node.dataset.nodeType;
        const reason = node.dataset.nodeReason;
        const features = JSON.parse(node.dataset.nodeFeatures);
        const gres = node.dataset.nodeGres;
        const annotation = node.dataset.nodeModalAnnotation;

        const totalCpus = Number(node.dataset.totalCpus);
        const allocatedCpus = Number(node.dataset.allocatedCpus);
        const cpuUtilization = Number(node.dataset.utilization);

        const totalGpus = Number(node.dataset.totalGpus);
        const allocatedGpus = Number(node.dataset.allocatedGpus);
        const gpuUtilization = node.dataset.gpuUtilization;

        const jobs = JSON.parse(node.dataset.nodeJobs);

        modalNodeDetails.innerHTML = `
            <h3>Overview</h3>

            <div class="detail-grid">
                <div>
                    <span class="detail-label">State</span>
                    <span>${escapeHTML(state || "ONLINE")}</span>
                </div>
                <div>
                    <span class="detail-label">Node Type</span>
                    <span>${escapeHTML(type)}</span>
                </div>
                <div>
                    <span class="detail-label">Annotation</span>
                    <span>${escapeHTML(annotation || "None")}</span>
                </div>
                <div>
                    <span class="detail-label">Reason</span>
                    <span>${escapeHTML(reason || "None")}</span>
                </div>
            </div>

            <h3>Hardware</h3>

            <div class="detail-grid">
                <div>
                    <span class="detail-label">CPUs</span>
                    <span>${escapeHTML(allocatedCpus)} / ${escapeHTML(totalCpus)}</span>
                </div>
                <div>
                    <span class="detail-label">CPU Utilization</span>
                    <span>${escapeHTML(cpuUtilization.toFixed(2))}%</span>
                </div>
                <div>
                    <span class="detail-label">GPUs</span>
                    <span>${escapeHTML(allocatedGpus)} / ${escapeHTML(totalGpus)}</span>
                </div>
                <div>
                    <span class="detail-label">GPU Utilization</span>
                    <span>${escapeHTML(gpuUtilization !== "" ? Number(gpuUtilization).toFixed(1) + "%" : "N/A")}</span>
                </div>
                <div>
                    <span class="detail-label">GRES</span>
                    <span>${escapeHTML(gres || "None")}</span>
                </div>
                <div>
                    <span class="detail-label">Features</span>
                    <span>${escapeHTML(features.join(", ") || "None")}</span>
                </div>
            </div>
            <h3>Running Jobs</h3>

            ${Object.keys(jobs).length > 0 ? `
                <div class="jobs-table-container">
                    <table class="jobs-table">
                        <thead>
                            <tr>
                                <th>Job ID</th>
                                <th>User</th>
                                <th>Partition</th>
                                <th>CPUs</th>
                                <th>GPUs</th>
                                <th>Restarts</th>
                                <th>Expected End</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${Object.entries(jobs)
                                .sort((a, b) => a[1].end_time - b[1].end_time)
                                .map(([jobId, job]) => `
                                    <tr>
                                        <td>${escapeHTML(jobId)}</td>
                                        <td>${escapeHTML(job.user)}</td>
                                        <td>${escapeHTML(job.partition)}</td>
                                        <td>${escapeHTML(job.cpu_count)}</td>
                                        <td>${escapeHTML(job.gpu_count)}</td>
                                        <td>${escapeHTML(job.restarts)}</td>
                                        <td>${new Date(job.end_time * 1000).toLocaleString("en-US", {
                                            month: "short",
                                            day: "numeric",
                                            hour: "numeric",
                                            minute: "2-digit"
                                        })}</td>
                                    </tr>
                                `).join("")}
                        </tbody>
                    </table>
                </div>
            ` : `
                <p class="no-jobs">No running jobs on this node.</p>
            `}
        `;

        nodeModal.style.display = "flex";
    }


    function closeNodeModal() {
        nodeModal.style.display = "none";
    }


    // ---- Modal event listeners ----

    nodes.forEach(function (node) {
        node.addEventListener("click", function () {
            openNodeModal(node);
        });
    });

    modalClose.addEventListener("click", closeNodeModal);

    nodeModal.addEventListener("click", function (event) {
        if (event.target === nodeModal) {
            closeNodeModal();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            closeNodeModal();
        }
    });

    function updateBars() {

        const selectedPartition = partitionSelect.value;
        const selectedUser = usernameInput.value.trim();
        const filterEnabled = showMatchingNodes.checked;
        const hideFullyUtilizedNodes = hideFullyUtilized.checked;

        const metrics = {
            totalNodes: 0,
            unavailableNodes: 0,
            totalCpus: 0,
            allocatedCpus: 0,
            totalGpus: 0,
            allocatedGpus: 0,
            visibleNodes: 0,
            visibleCpus: 0,
            visibleGpus: 0
        };


        // ---- Process each node ----

        nodes.forEach(function (node) {

            const partitions = JSON.parse(node.dataset.partitions);
            const users = JSON.parse(node.dataset.users);


            // ---- Determine highlighted allocation ----

            let selectedAllocation = { cpu: 0, gpu: 0 };

            if (selectedUser && selectedPartition) {

                // A specific user within a specific partition
                selectedAllocation =
                    users[selectedUser]?.[selectedPartition] || selectedAllocation;

            } else if (selectedUser) {

                // All allocations belonging to a specific user
                selectedAllocation =
                    users[selectedUser]?.total || selectedAllocation;

            } else if (selectedPartition) {

                // All allocations belonging to a specific partition
                selectedAllocation =
                    partitions[selectedPartition] || selectedAllocation;

            }


            // ---- CPU utilization ----

            const totalCpus = Number(node.dataset.totalCpus);
            const allocatedCpus = Number(node.dataset.allocatedCpus);

            const selectedCpus = Number(selectedAllocation.cpu || 0);
            const otherCpus = allocatedCpus - selectedCpus;

            const selectedCpuWidth = (selectedCpus / totalCpus) * 100;
            const otherCpuWidth = (otherCpus / totalCpus) * 100;

            node.querySelector(".cpu-utilization .selected-allocation").style.width =
                selectedCpuWidth + "%";

            node.querySelector(".cpu-utilization .other-allocation").style.width =
                otherCpuWidth + "%";


            // ---- GPU utilization ----

            const totalGpus = Number(node.dataset.totalGpus);
            const allocatedGpus = Number(node.dataset.allocatedGpus);

            const selectedGpus = Number(selectedAllocation.gpu || 0);
            const otherGpus = allocatedGpus - selectedGpus;

            // Standard nodes have no GPU bar, so skip the bar calculations.
            if (totalGpus > 0) {

                const selectedGpuWidth = (selectedGpus / totalGpus) * 100;
                const otherGpuWidth = (otherGpus / totalGpus) * 100;

                node.querySelector(".gpu-utilization .selected-allocation").style.width =
                    selectedGpuWidth + "%";

                node.querySelector(".gpu-utilization .other-allocation").style.width =
                    otherGpuWidth + "%";
            }


            // ---- Node filtering ----

            const hasMatchingAllocation = selectedCpus > 0 || selectedGpus > 0;

            const hasSelection = selectedPartition !== "" || selectedUser !== "";

            const cpuFull = allocatedCpus >= totalCpus;
            const gpuFull = totalGpus > 0 && allocatedGpus >= totalGpus;

            const isFullyUtilized = cpuFull || gpuFull;
            const isUnavailable =
                node.dataset.nodeState === "DOWN" ||
                node.dataset.nodeState === "DRAIN";
            
                metrics.totalNodes++;
                metrics.totalCpus += totalCpus;
                metrics.allocatedCpus += allocatedCpus;
                metrics.totalGpus += totalGpus;
                metrics.allocatedGpus += allocatedGpus;

                if (isUnavailable) {
                    metrics.unavailableNodes++;
                }


            const shouldHide =
                (filterEnabled && hasSelection && !hasMatchingAllocation) ||
                (hideFullyUtilizedNodes && isFullyUtilized) ||
                (hideUnavailableNodes.checked && isUnavailable);

            node.style.display = shouldHide ? "none" : "";
            // ---- Visible node metrics ----

            if (!shouldHide) {
                metrics.visibleNodes++;
                metrics.visibleCpus += totalCpus;
                metrics.visibleGpus += totalGpus;
            }

        });

        // ---- Update metrics display ----

        document.getElementById("total-nodes").textContent = metrics.totalNodes;
        document.getElementById("unavailable-nodes").textContent = metrics.unavailableNodes;
        document.getElementById("total-cpus").textContent = metrics.totalCpus.toLocaleString();
        document.getElementById("allocated-cpus").textContent = metrics.allocatedCpus.toLocaleString();
        document.getElementById("total-gpus").textContent = metrics.totalGpus;
        document.getElementById("allocated-gpus").textContent = metrics.allocatedGpus;

        document.getElementById("visible-nodes").textContent = metrics.visibleNodes;
        document.getElementById("visible-cpus").textContent = metrics.visibleCpus.toLocaleString();
        document.getElementById("visible-gpus").textContent = metrics.visibleGpus;


        // ---- Hide empty node sections ----

        sections.forEach(function (section) {

            const sectionNodes = section.querySelectorAll(".node");

            const hasVisibleNodes = Array.from(sectionNodes).some(
                function (node) {
                    return node.style.display !== "none";
                }
            );

            section.style.display = hasVisibleNodes ? "" : "none";

        });
    }
    function sortNodeSection(section) {

        const sortSelect = section.querySelector(".node-sort");
        const sortOrder = sortSelect.value;

        const sectionNodes = Array.from(
            section.querySelectorAll(".node")
        );

        sectionNodes.sort(function (a, b) {

            const utilizationA = Number(a.dataset.utilization);
            const utilizationB = Number(b.dataset.utilization);

            if (sortOrder === "asc") {
                return utilizationA - utilizationB;
            }

            return utilizationB - utilizationA;

        });

        sectionNodes.forEach(function (node) {
            section.appendChild(node);
        });
    }

    const clusterSelect = document.getElementById("cluster-select");

    if (clusterSelect) {
        clusterSelect.addEventListener("change", function () {
            const selectedCluster = this.value;

            const url = new URL(window.location.href);
            url.searchParams.set("cluster", selectedCluster);

            window.location.href = url.toString();
        });
    }

    // ---- Event listeners ----

    partitionSelect.addEventListener("change", updateBars);
    usernameInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        updateBars();
    }
    });
    showMatchingNodes.addEventListener("change", updateBars);
    hideFullyUtilized.addEventListener("change", updateBars);
    hideUnavailableNodes.addEventListener("change", updateBars);

    sections.forEach(function (section) {

    const sortSelect = section.querySelector(".node-sort");

    sortSelect.addEventListener("change", function () {
        sortNodeSection(section);
    });

});
    // ---- Initial display ----

    updateBars();

});
