---
icon: material/book-open-variant
---


[Subscribe to our newsletter](#){ .md-button .md-button--primary }

# Cluster Explorer

Cluster Explorer is a web application developed to provide users with an interactive view of an HPC compute cluster's resources and node availability. 

Rather than relying exclusively on command-line tools to inspect cluster status, which adds to a feeling of an HPC system being a "black box" (especially for new users), Cluster Explorer provides a graphical interface for exploring nodes, viewing resource allocations, and understanding the current state of cluster resources. This was originally motivated by my own desire to have a quick and easy way to visualize resource usage and availability. For that, I wrote a CLI called [`nodes-busy`](https://github.com/SaraMWillis/slurm-wrappers). Cluster Explorer is the newest incarnation of this user tool, built with Flask to make it a shinier web application. 

## Features

Cluster Explorer provides several tools to help users explore and understand cluster resources:

- **Cluster overview:** View the current state of compute nodes across supported clusters.
- **Node information:** Inspect individual nodes and their associated hardware resources.
- **Resource visibility:** Explore CPU and GPU resource availability and usage.
- **Partition filtering:** Narrow node listings by Slurm partition.
- **Search and filtering:** Find specific nodes and filter results based on relevant attributes.
- **Detailed node information:** View additional configuration and resource information for individual nodes.

## Supported Clusters

Cluster Explorer provides information for supported University of Arizona Research Computing clusters. I'm working on making this application more portable by adding customizable settings add to a single customizable yaml file, hopefully improving portability. 

