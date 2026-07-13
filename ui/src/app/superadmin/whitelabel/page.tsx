"use client";

import { Edit, Loader2, Trash, UploadCloud } from 'lucide-react';
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAppConfig } from "@/context/AppConfigContext";
import { resolveBrowserBackendUrl } from "@/lib/apiClient";
import { useAuth } from '@/lib/auth';

interface WhitelabelConfig {
  domain: string;
  application_name: string;
  logo_url: string | null;
  favicon_url: string | null;
  sidebar_preference: string;
  color_theme: string;
}

export default function WhitelabelSuperadminPage() {
    const { getAccessToken } = useAuth();
    const { config } = useAppConfig();
    const [configs, setConfigs] = useState<WhitelabelConfig[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [isUploadingLogo, setIsUploadingLogo] = useState(false);
    const [isUploadingFavicon, setIsUploadingFavicon] = useState(false);
    const logoInputRef = useRef<HTMLInputElement>(null);
    const faviconInputRef = useRef<HTMLInputElement>(null);

    // Form state
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState<WhitelabelConfig>({
        domain: "",
        application_name: "",
        logo_url: "",
        favicon_url: "",
        sidebar_preference: "both",
        color_theme: "default"
    });

    const fetchConfigs = async () => {
        try {
            const token = await getAccessToken();
            if (!token) return;
            const baseUrl = resolveBrowserBackendUrl(config?.backendApiEndpoint);
            const res = await fetch(`${baseUrl}/api/v1/whitelabel`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                setConfigs(await res.json());
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchConfigs();
    }, [config?.backendApiEndpoint]);

    const handleFileUpload = async (file: File, type: 'logo' | 'favicon') => {
        try {
            if (type === 'logo') setIsUploadingLogo(true);
            else setIsUploadingFavicon(true);

            const token = await getAccessToken();
            if (!token) return;

            const baseUrl = resolveBrowserBackendUrl(config?.backendApiEndpoint);
            
            // 1. Get presigned URL
            const presignedRes = await fetch(`${baseUrl}/api/v1/superuser/whitelabel/presigned-logo-url`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    file_name: file.name,
                    file_size: file.size,
                    content_type: file.type || 'image/png'
                })
            });

            if (!presignedRes.ok) {
                throw new Error("Failed to get presigned upload URL");
            }

            const { upload_url, file_key } = await presignedRes.json();

            // 2. Upload to S3/MinIO
            const uploadRes = await fetch(upload_url, {
                method: 'PUT',
                body: file,
                headers: {
                    'Content-Type': file.type || 'image/png'
                }
            });

            if (!uploadRes.ok) {
                throw new Error("Failed to upload file to storage");
            }

            // 3. Update form data with the new URL (in this case, just use the file_key to generate a public URL if needed, 
            // but assuming S3 is configured, we can construct the URL or we can fetch a signed url.
            // Since whitelabel assets need to be public, we can store a relative path or construct the public URL.)
            // Assuming the UI has a way to resolve S3 URLs, or we can just save the file_key.
            // But let's assume we store the direct public URL (or backend resolves it). Let's save the file_key path.
            // We'll store the relative path `/api/v1/s3/signed-url?key=${file_key}&inline=true` 
            // or if it's public: `https://.../bucket/${file_key}`
            // The simplest is to store the key and let the app resolve it, but the existing code used URLs like `/logo.png`.
            // Let's store the `file_key` prepended with a proxy endpoint or let's just store the S3 signed URL proxy path.
            const proxyUrl = `${baseUrl}/api/v1/s3/signed-url?key=${encodeURIComponent(file_key)}&inline=true`;

            if (type === 'logo') {
                setFormData(prev => ({ ...prev, logo_url: proxyUrl }));
            } else {
                setFormData(prev => ({ ...prev, favicon_url: proxyUrl }));
            }

        } catch (err: any) {
            console.error(err);
            setError(err.message || "Upload failed");
        } finally {
            if (type === 'logo') setIsUploadingLogo(false);
            else setIsUploadingFavicon(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        try {
            const token = await getAccessToken();
            if (!token) return;

            const baseUrl = resolveBrowserBackendUrl(config?.backendApiEndpoint);
            const method = isEditing ? 'PUT' : 'POST';
            const url = isEditing
                ? `${baseUrl}/api/v1/whitelabel/${formData.domain}`
                : `${baseUrl}/api/v1/whitelabel`;

            const payload = {
                ...formData,
                logo_url: formData.logo_url || null,
                favicon_url: formData.favicon_url || null,
            };

            const res = await fetch(url, {
                method,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setFormData({
                    domain: "", application_name: "", logo_url: "", favicon_url: "", sidebar_preference: "both", color_theme: "default"
                });
                setIsEditing(false);
                fetchConfigs();
            } else {
                const data = await res.json();
                setError(data.detail || "Failed to save configuration");
            }
        } catch (e) {
            setError("Network error");
        }
    };

    const handleDelete = async (domain: string) => {
        if (!confirm(`Are you sure you want to delete configuration for ${domain}?`)) return;

        try {
            const token = await getAccessToken();
            if (!token) return;

            const baseUrl = resolveBrowserBackendUrl(config?.backendApiEndpoint);
            const res = await fetch(`${baseUrl}/api/v1/whitelabel/${domain}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.ok) {
                fetchConfigs();
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleEdit = (c: WhitelabelConfig) => {
        setFormData({
            domain: c.domain,
            application_name: c.application_name,
            logo_url: c.logo_url || "",
            favicon_url: c.favicon_url || "",
            sidebar_preference: c.sidebar_preference,
            color_theme: c.color_theme,
        });
        setIsEditing(true);
    };

    return (
        <div className="container mx-auto p-8 max-w-5xl">
            <h1 className="text-3xl font-bold mb-8">Whitelabel Configuration</h1>

            <Card className="mb-8">
                <CardHeader>
                    <CardTitle>{isEditing ? "Edit" : "Add"} Domain Branding</CardTitle>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Domain</Label>
                                <Input
                                    required
                                    disabled={isEditing}
                                    placeholder="e.g. cloudospire.in"
                                    value={formData.domain}
                                    onChange={e => setFormData({...formData, domain: e.target.value})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Application Name</Label>
                                <Input
                                    required
                                    placeholder="e.g. CloudOspire Voice AI"
                                    value={formData.application_name}
                                    onChange={e => setFormData({...formData, application_name: e.target.value})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Logo URL</Label>
                                <div className="flex gap-2">
                                    <Input
                                        placeholder="/logo.png or https://..."
                                        value={formData.logo_url || ""}
                                        onChange={e => setFormData({...formData, logo_url: e.target.value})}
                                        className="flex-1"
                                    />
                                    <input 
                                        type="file" 
                                        accept="image/*" 
                                        className="hidden" 
                                        ref={logoInputRef}
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) handleFileUpload(file, 'logo');
                                        }}
                                    />
                                    <Button 
                                        type="button" 
                                        variant="outline" 
                                        size="icon"
                                        disabled={isUploadingLogo}
                                        onClick={() => logoInputRef.current?.click()}
                                    >
                                        {isUploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Favicon URL</Label>
                                <div className="flex gap-2">
                                    <Input
                                        placeholder="/favicon.ico or https://..."
                                        value={formData.favicon_url || ""}
                                        onChange={e => setFormData({...formData, favicon_url: e.target.value})}
                                        className="flex-1"
                                    />
                                    <input 
                                        type="file" 
                                        accept="image/*" 
                                        className="hidden" 
                                        ref={faviconInputRef}
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) handleFileUpload(file, 'favicon');
                                        }}
                                    />
                                    <Button 
                                        type="button" 
                                        variant="outline" 
                                        size="icon"
                                        disabled={isUploadingFavicon}
                                        onClick={() => faviconInputRef.current?.click()}
                                    >
                                        {isUploadingFavicon ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {error && <p className="text-red-500 text-sm">{error}</p>}

                        <div className="flex gap-2">
                            <Button type="submit">
                                {isEditing ? "Update" : "Create"} Configuration
                            </Button>
                            {isEditing && (
                                <Button type="button" variant="outline" onClick={() => {
                                    setIsEditing(false);
                                    setFormData({ domain: "", application_name: "", logo_url: "", favicon_url: "", sidebar_preference: "both", color_theme: "default" });
                                }}>
                                    Cancel
                                </Button>
                            )}
                        </div>
                    </form>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Configured Domains</CardTitle>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Domain</TableHead>
                                    <TableHead>App Name</TableHead>
                                    <TableHead>Logo</TableHead>
                                    <TableHead>Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {configs.map(c => (
                                    <TableRow key={c.domain}>
                                        <TableCell className="font-mono">{c.domain}</TableCell>
                                        <TableCell>{c.application_name}</TableCell>
                                        <TableCell>
                                            {c.logo_url && <img src={c.logo_url} className="h-6 object-contain" alt="Logo" />}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <Button variant="ghost" size="icon" onClick={() => handleEdit(c)}>
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                <Button variant="ghost" size="icon" onClick={() => handleDelete(c.domain)} className="text-red-500 hover:text-red-700">
                                                    <Trash className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {configs.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                                            No domains configured yet.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
