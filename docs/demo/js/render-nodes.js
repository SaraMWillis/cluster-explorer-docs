/*
 * Static-data renderer for the Cluster Explorer documentation demo.
 * The JSON shape intentionally mirrors the processed cluster_data object
 * used by the Flask application. This file only creates the DOM; app.js
 * continues to own filtering, sorting, metrics, allocation bars, and modals.
 */
(function () {
    const DATA_DIR = "data/";
    const TYPE_LABELS = {
        default: "Standard Nodes",
        gpu_nodes: "GPU Nodes",
        high_memory: "High Memory Nodes"
    };

    function element(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined && text !== null) el.textContent = String(text);
        return el;
    }

    function setData(nodeEl, node) {
        nodeEl.dataset.nodeName = node.name ?? "";
        nodeEl.dataset.totalCpus = Number(node.effective_cpus ?? 0);
        nodeEl.dataset.allocatedCpus = Number(node.alloc_cpus ?? 0);
        nodeEl.dataset.totalGpus = Number(node.gpus_on_node ?? 0);
        nodeEl.dataset.allocatedGpus = Number(node.gpus_allocated ?? 0);
        nodeEl.dataset.partitions = JSON.stringify(node.PARTITIONS ?? {});
        nodeEl.dataset.users = JSON.stringify(node.USERS ?? {});
        nodeEl.dataset.nodeState = node.state ?? "";
        nodeEl.dataset.nodeType = TYPE_LABELS[node.type] ?? node.type ?? "Unknown";
        nodeEl.dataset.nodeReason = node.reason ?? "";
        nodeEl.dataset.nodeFeatures = JSON.stringify(node.features ?? []);
        nodeEl.dataset.nodeGres = node.gres ?? "";
        nodeEl.dataset.nodeAnnotation = node.annotation ?? "";
        nodeEl.dataset.nodeModalAnnotation = node.modal_display_annotation ?? "";
        nodeEl.dataset.utilization = Number(node.utilization ?? 0);
        nodeEl.dataset.gpuUtilization = node.gpu_utilization == null ? "" : node.gpu_utilization;
        nodeEl.dataset.nodeJobs = JSON.stringify(node.JOBS ?? {});
    }

    function renderNode(node) {
        const stateClass = String(node.state ?? "").toLowerCase();
        const nodeEl = element("div", `node ${stateClass}`.trim());
        setData(nodeEl, node);

        const name = element("span", "node-name", `${node.name ?? "Unnamed node"} ${node.annotation ?? ""}`.trim());
        nodeEl.appendChild(name);

        const utilization = element("div", "utilization-container");
        const cpu = element("div", "cpu-utilization");
        const cpuTrack = element("div", "utilization-track");
        const cpuBar = element("div", "utilization-bar");
        const cpuCapacity = Number(node.effective_cpus ?? 0);
        const maxCpus = window.clusterDemoMaxCpus || cpuCapacity || 1;
        cpuBar.style.width = `${(cpuCapacity / maxCpus) * 100}%`;
        cpuBar.append(element("div", "utilization-fill other-allocation"));
        cpuBar.append(element("div", "utilization-fill selected-allocation"));
        cpuTrack.appendChild(cpuBar);
        cpu.appendChild(cpuTrack);
        cpu.appendChild(element("span", `utilization-value ${stateClass}`.trim(), `${Number(node.utilization ?? 0).toFixed(2)}%`));
        utilization.appendChild(cpu);

        const gpu = element("div", "gpu-utilization");
        if (node.gpu_utilization != null) {
            const gpuTrack = element("div", "utilization-track");
            const gpuBar = element("div", "utilization-bar");
            const gpuCapacity = Number(node.gpus_on_node ?? 0);
            const maxGpus = window.clusterDemoMaxGpus || gpuCapacity || 1;
            gpuBar.style.width = `${(gpuCapacity / maxGpus) * 100}%`;
            gpuBar.append(element("div", "utilization-fill other-allocation"));
            gpuBar.append(element("div", "utilization-fill selected-allocation"));
            gpuTrack.appendChild(gpuBar);
            gpu.appendChild(gpuTrack);
            gpu.appendChild(element("span", "gpu-utilization-value", `${Number(node.gpu_utilization).toFixed(1)}%`));
        }
        utilization.appendChild(gpu);
        nodeEl.appendChild(utilization);

        const stateText = node.state ?? "";
        const codeText = node.node_code ? ` [${node.node_code}]` : "";
        nodeEl.appendChild(element("span", "node-state", `${stateText}${codeText}`));
        return nodeEl;
    }

    async function loadDemo() {
        const [clusterResponse, partitionsResponse] = await Promise.all([
            fetch(`${DATA_DIR}demo_cluster.json`),
            fetch(`${DATA_DIR}partitions.json`)
        ]);
        if (!clusterResponse.ok || !partitionsResponse.ok) {
            throw new Error("Could not load demo_cluster.json or partitions.json. Check the data/ paths and serve the demo over HTTP.");
        }
        const clusterData = await clusterResponse.json();
        const partitions = await partitionsResponse.json();
        const nodes = Object.values(clusterData);
        const maxCpus = Math.max(1, ...nodes.map(n => Number(n.effective_cpus ?? 0)));
        const maxGpus = Math.max(1, ...nodes.map(n => Number(n.gpus_on_node ?? 0)));
        window.clusterDemoMaxCpus = maxCpus;
        window.clusterDemoMaxGpus = maxGpus;

        const partitionSelect = document.getElementById("partition");
        partitions.forEach(partition => partitionSelect.appendChild(new Option(partition, partition)));

        const sectionsRoot = document.getElementById("node-sections");
        const typeOrder = ["default", "gpu_nodes", "high_memory"];
        typeOrder.forEach(typeKey => {
            const typedNodes = nodes.filter(node => node.type === typeKey)
                .sort((a, b) => Number(b.utilization ?? 0) - Number(a.utilization ?? 0));
            if (!typedNodes.length) return;

            const section = element("section", "node-section");
            const header = element("div", "node-section-header");
            header.appendChild(element("h2", "", TYPE_LABELS[typeKey] ?? typeKey));
            const sortControl = element("div", "node-sort-control");
            sortControl.appendChild(element("label", "", "Sort:"));
            const sortSelect = element("select", "node-sort");
            sortSelect.append(new Option("Most utilized first", "desc"), new Option("Least utilized first", "asc"));
            sortControl.appendChild(sortSelect);
            header.appendChild(sortControl);
            section.appendChild(header);
            typedNodes.forEach(node => section.appendChild(renderNode(node)));
            sectionsRoot.appendChild(section);
        });

        const reasonGroups = new Map();
        nodes.filter(node => node.reason).forEach(node => {
            const reason = node.reason;
            if (!reasonGroups.has(reason)) reasonGroups.set(reason, node.node_code ?? "");
        });
        if (reasonGroups.size) {
            const legend = document.getElementById("reason-legend");
            const entries = document.getElementById("reason-entries");
            reasonGroups.forEach((code, reason) => {
                const row = element("div", "reason-entry");
                if (code) row.appendChild(element("span", "reason-code", `[${code}]`));
                row.appendChild(element("span", "reason-text", reason));
                entries.appendChild(row);
            });
            legend.hidden = false;
        }
    }

    // app.js awaits this promise before querying .node elements.
    window.clusterDemoReady = loadDemo().catch(error => {
        console.error(error);
        const message = element("div", "error-message", `Cluster Explorer demo could not load: ${error.message}`);
        document.querySelector("main")?.prepend(message);
        throw error;
    });
})();
