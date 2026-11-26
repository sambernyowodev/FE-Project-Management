import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Trash2, Calendar, Link as LinkIcon, User, Layers, CalendarDays } from 'lucide-react';
import {
  useGetProject,
  useCreateProject,
  useUpdateProject,
  useDeleteProject
} from '@/modules/projects/hooks/useProjects';
import { useGetMasterProjects, useCreateMasterProject } from '@/modules/master/projects/hooks/useMasterProjects';
import { useGetUsers } from '@/modules/master/users/hooks/useUsers';
import { useGetPurchaseOrders } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetCompanies } from '@/modules/master/companies/hooks/useCompanies';
import { useGetDepartments } from '@/modules/master/departments/hooks/useDepartments';
import { useGetBusinessOwners } from '@/modules/master/business-owners/hooks/useBusinessOwners';
import { useGetHolidays } from '@/modules/master/holidays/hooks/useHolidays';
import {
  calculateWorkingMandays,
  calculateCalendarDays,
  isNationalHoliday,
  createHolidayMap
} from '@/shared/lib/project-calculations';
import { ProjectStatus } from '@/shared/constants/enums';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { AuditInfo } from '@/shared/components/common/AuditInfo';


const STATUS_OPTIONS = Object.values(ProjectStatus);

export function ProjectFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const { data: project, isLoading: isProjectLoading } = useGetProject(id || '');
  const { data: masterProjectsRes } = useGetMasterProjects({ perPage: 1000 });
  const masterProjects = masterProjectsRes?.data || [];

  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();
  const deleteMutation = useDeleteProject();
  const createMasterMutation = useCreateMasterProject();

  const { data: poRes } = useGetPurchaseOrders({ perPage: 100 });
  const purchaseOrders = poRes?.data || [];

  const [selectedMasterId, setSelectedMasterId] = useState<string>('');
  const [newAppName, setNewAppName] = useState('');
  const [isPicDropdownOpen, setIsPicDropdownOpen] = useState(false);
  const picContainerRef = useRef<HTMLDivElement>(null);
  const [isMasterDropdownOpen, setIsMasterDropdownOpen] = useState(false);
  const [masterSearchQuery, setMasterSearchQuery] = useState('');
  const masterContainerRef = useRef<HTMLDivElement>(null);
  const { data: usersRes } = useGetUsers({ perPage: 100 });
  const activeMembers = (usersRes?.data || []).filter((u: any) => u.isActive);

  const { data: companies = [] } = useGetCompanies();
  const { data: holidays = [] } = useGetHolidays();
  const holidayMap = useMemo(() => createHolidayMap(holidays), [holidays]);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    companyId: '',
    departmentId: '',
    businessOwnerId: '',
    picClient: '',
    picInternal: '',
    platform: '',
    customer: '',
    status: ProjectStatus.PLANNING as string,
    timelineRemark: '',
    startDate: '',
    endDate: '',
    duration: '',
    totalMandays: '',
    progressPct: '0',
    repositoryLink: '',
    timelineLink: '',
    remarks: '',
    poId: '',
    isBilled: false
  });

  const { data: departments = [] } = useGetDepartments(formData.companyId || undefined);
  const { data: rawBusinessOwners = [] } = useGetBusinessOwners({
    companyId: formData.companyId || undefined,
    departmentId: formData.departmentId || undefined,
  });

  const businessOwners = (formData.companyId && formData.departmentId)
    ? rawBusinessOwners.filter(b => {
        const matchesDept = b.departmentId === formData.departmentId;
        const matchesComp = !formData.companyId ||
          b.department?.companyId === formData.companyId ||
          b.department?.company?.id === formData.companyId ||
          departments.some(d => d.id === b.departmentId && (!d.companyId || d.companyId === formData.companyId));
        return matchesDept && matchesComp;
      })
    : [];

  useEffect(() => {
    if (project && isEditing) {
      const sDate = project.startDate ? project.startDate.split('T')[0] : '';
      const eDate = project.endDate ? project.endDate.split('T')[0] : '';
      const calDays = (sDate && eDate) ? calculateCalendarDays(sDate, eDate) : '';

      setFormData({
        name: project.name || '',
        description: project.description || '',
        companyId: project.companyId || '',
        departmentId: project.departmentId || '',
        businessOwnerId: project.businessOwnerId || '',
        picClient: project.picClient || '',
        picInternal: project.picInternal || '',
        platform: project.platform || '',
        customer: project.customer || '',
        status: project.status || ProjectStatus.PLANNING,
        timelineRemark: project.timelineRemark || '',
        startDate: sDate,
        endDate: eDate,
        duration: calDays ? String(calDays) : '',
        totalMandays: project.totalMandays !== undefined && project.totalMandays !== null ? String(project.totalMandays) : '',
        progressPct: project.progressPct !== undefined && project.progressPct !== null ? String(project.progressPct) : '0',
        repositoryLink: project.repositoryLink || '',
        timelineLink: project.timelineLink || '',
        remarks: project.remarks || '',
        poId: project.poId || '',
        isBilled: Boolean(project.isBilled)
      });
      setSelectedMasterId(project.applicationId ? String(project.applicationId) : (project.projectId ? String(project.projectId) : 'none'));
    }
  }, [project, isEditing]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (picContainerRef.current && !picContainerRef.current.contains(event.target as Node)) {
        setIsPicDropdownOpen(false);
      }
      if (masterContainerRef.current && !masterContainerRef.current.contains(event.target as Node)) {
        setIsMasterDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const filteredPics = activeMembers.filter((member: any) =>
    member.fullName.toLowerCase().includes(formData.picInternal.toLowerCase())
  );

  const startHoliday = useMemo(() => isNationalHoliday(formData.startDate, holidayMap), [formData.startDate, holidayMap]);
  const endHoliday = useMemo(() => isNationalHoliday(formData.endDate, holidayMap), [formData.endDate, holidayMap]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const next = { ...prev, [name]: value };

      if ((name === 'startDate' || name === 'endDate') && typeof value === 'string') {
        const sDate = name === 'startDate' ? value : prev.startDate;
        const eDate = name === 'endDate' ? value : prev.endDate;

        if (sDate && eDate) {
          const calDays = calculateCalendarDays(sDate, eDate);
          const workDays = calculateWorkingMandays(sDate, eDate, holidayMap);
          if (calDays >= 0) {
            next.duration = String(calDays);
            next.totalMandays = String(workDays);
          }
        } else {
          next.duration = '';
        }
      }

      return next;
    });
  };

  const handleMasterSelection = (value: string) => {
    setSelectedMasterId(value);

    if (value === 'new') {
      setNewAppName('');
    } else if (value) {
      const selectedMaster = masterProjects.find(mp => String(mp.id) === value);
      if (selectedMaster) {
        setFormData(prev => ({
          ...prev,
          platform: selectedMaster.platform || prev.platform,
        }));
      }
    }
  };

  const filteredMasterProjects = masterProjects.filter(mp =>
    mp.name.toLowerCase().includes(masterSearchQuery.toLowerCase()) ||
    ((mp.applicationCode || mp.projectCode || '').toLowerCase().includes(masterSearchQuery.toLowerCase()))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (selectedMasterId === 'new' && !newAppName.trim()) {
      alert('Silakan masukkan Nama Aplikasi Baru terlebih dahulu');
      return;
    }

    if (!formData.name.trim()) {
      alert('Silakan masukkan Nama Project');
      return;
    }

    if (formData.startDate && formData.endDate) {
      if (new Date(formData.startDate) > new Date(formData.endDate)) {
        alert('Tanggal Selesai Project tidak boleh lebih kecil dari Tanggal Mulai Project');
        return;
      }
    }

    try {
      let targetProjectId: string | null = null;

      // 1. If it's a new master application, create it first
      if (selectedMasterId === 'new') {
        const newMaster = await createMasterMutation.mutateAsync({
          name: newAppName.trim(),
          description: formData.description || undefined,
          platform: formData.platform || undefined,
        });
        targetProjectId = newMaster.id;
      } else if (selectedMasterId && selectedMasterId !== 'none') {
        targetProjectId = selectedMasterId;
      }

      const dataToSend: any = {
        applicationId: targetProjectId,
        projectId: targetProjectId,
        name: formData.name.trim(),
        description: formData.description,
        companyId: formData.companyId || undefined,
        departmentId: formData.departmentId || undefined,
        businessOwnerId: formData.businessOwnerId || undefined,
        picClient: formData.picClient || undefined,
        picInternal: formData.picInternal || undefined,
        platform: formData.platform || undefined,
        customer: formData.customer || undefined,
        startDate: formData.startDate || undefined,
        endDate: formData.endDate || undefined,
        totalMandays: formData.totalMandays ? Math.round(Number(String(formData.totalMandays).replace(',', '.'))) : undefined,
        status: formData.status,
        timelineRemark: formData.timelineRemark || undefined,
        repositoryLink: formData.repositoryLink || undefined,
        timelineLink: formData.timelineLink || undefined,
        remarks: formData.remarks || undefined,
        poId: formData.poId || undefined,
        isBilled: formData.isBilled,
      };

      if (isEditing) {
        updateMutation.mutate(
          { id: id!, data: dataToSend },
          {
            onSuccess: () => {
              navigate('/projects');
            }
          }
        );
      } else {
        createMutation.mutate(dataToSend, {
          onSuccess: () => {
            navigate('/projects');
          }
        });
      }
    } catch (err: any) {
      alert(err.message || 'Gagal menyimpan project');
    }
  };

  const handleDelete = () => {
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    deleteMutation.mutate(id!, {
      onSuccess: () => {
        setIsDeleteDialogOpen(false);
        navigate('/projects');
      },
      onError: () => {
        setIsDeleteDialogOpen(false);
      }
    });
  };

  if (isEditing && isProjectLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
        <span className="ml-3 text-secondary">Loading project details...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="p-2 hover:bg-surface-container-low rounded-full transition-colors cursor-pointer text-secondary"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-on-background mb-1">
              {isEditing ? 'Edit Project' : 'Create Project'}
            </h1>
            <p className="text-secondary text-sm">
              {isEditing ? 'Update enterprise project settings, dates, and repositories.' : 'Register a new project in the system.'}
            </p>
          </div>
        </div>
        {isEditing && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(`/projects/${id}/timeline`)}
              className="flex items-center gap-2 px-3.5 py-2 bg-primary/10 text-primary border border-primary/25 rounded-lg hover:bg-primary/20 transition-all text-sm font-semibold shadow-xs cursor-pointer"
              title="Buka Halaman Project Timeline & Gantt"
            >
              <CalendarDays className="w-4 h-4" />
              <span>Project Timeline & Gantt</span>
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="flex items-center gap-2 px-3.5 py-2 border border-error/30 text-error rounded-lg hover:bg-error/5 transition-colors text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
              disabled={deleteMutation.isPending}
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Project</span>
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Info Card */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-6">
              <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
                <Layers className="w-5 h-5 text-primary" />
                <span>General Information</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-2" ref={masterContainerRef}>
                  <label className="text-sm font-semibold text-on-background">Master Aplikasi</label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsMasterDropdownOpen(!isMasterDropdownOpen)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background font-semibold text-left flex justify-between items-center cursor-pointer"
                    >
                      <span className={selectedMasterId && selectedMasterId !== 'none' ? 'text-on-background' : 'text-secondary'}>
                        {selectedMasterId === 'new'
                          ? ' + Tambah Aplikasi Baru '
                          : selectedMasterId === 'none'
                            ? '-- Tanpa Master Aplikasi --'
                            : masterProjects.find(mp => String(mp.id) === selectedMasterId)
                              ? masterProjects.find(mp => String(mp.id) === selectedMasterId)?.name
                              : isEditing && project
                                ? (project.application?.name || '-- Tanpa Master Aplikasi --')
                                : '-- Pilih Master Aplikasi (Opsional) --'}
                      </span>
                      <span className="text-secondary text-xs">▼</span>
                    </button>

                    {isMasterDropdownOpen && (
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg flex flex-col p-2 gap-2 max-h-80">
                        <input
                          type="text"
                          placeholder="Cari Master Aplikasi..."
                          value={masterSearchQuery}
                          onChange={e => setMasterSearchQuery(e.target.value)}
                          className="w-full px-3 py-1.5 border border-outline-variant rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary bg-background"
                          autoFocus
                        />
                        <div className="overflow-y-auto flex flex-col max-h-48 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              handleMasterSelection('none');
                              setIsMasterDropdownOpen(false);
                              setMasterSearchQuery('');
                            }}
                            className={`w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low text-secondary font-medium rounded transition-colors cursor-pointer ${selectedMasterId === 'none' ? 'bg-surface-container-high font-bold' : ''}`}
                          >
                            -- Tanpa Master Aplikasi --
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleMasterSelection('new');
                              setIsMasterDropdownOpen(false);
                              setMasterSearchQuery('');
                            }}
                            className={`w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low text-primary font-bold rounded transition-colors cursor-pointer ${selectedMasterId === 'new' ? 'bg-surface-container-high' : ''}`}
                          >
                            + Tambah Aplikasi Baru
                          </button>

                          {filteredMasterProjects.length > 0 ? (
                            filteredMasterProjects.map(mp => (
                              <button
                                key={mp.id}
                                type="button"
                                onClick={() => {
                                  handleMasterSelection(String(mp.id));
                                  setIsMasterDropdownOpen(false);
                                  setMasterSearchQuery('');
                                }}
                                className={`w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low rounded transition-colors cursor-pointer ${selectedMasterId === String(mp.id) ? 'bg-surface-container-high font-bold' : ''}`}
                              >
                                {mp.name}
                              </button>
                            ))
                          ) : (
                            <div className="px-3 py-2 text-xs text-secondary text-center">
                              Tidak ditemukan master aplikasi
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {selectedMasterId === 'new' && (
                  <div className="flex flex-col gap-2">
                    <label htmlFor="newAppName" className="text-sm font-semibold text-primary">
                      Nama Master Aplikasi Baru *
                    </label>
                    <input
                      id="newAppName"
                      type="text"
                      required
                      value={newAppName}
                      onChange={e => setNewAppName(e.target.value)}
                      className="w-full px-4 py-2.5 border border-primary/50 ring-2 ring-primary/10 rounded-lg text-sm bg-background font-semibold"
                      placeholder="e.g. Polaris, HCM Web, Digipos"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <label htmlFor="name" className="text-sm font-semibold text-on-background">Nama Project *</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                    placeholder="e.g. Polaris Sprint 6, Revamp Modul Cuti..."
                  />
                </div>

                {/* Company Master Data */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="companyId" className="text-sm font-semibold text-on-background">
                    Customer / Company
                  </label>
                  <select
                    id="companyId"
                    name="companyId"
                    value={formData.companyId}
                    onChange={(e) => {
                      const companyId = e.target.value;
                      const selectedComp = companies.find(c => c.id === companyId);
                      setFormData(prev => ({
                        ...prev,
                        companyId,
                        departmentId: '',
                        businessOwnerId: '',
                        customer: selectedComp ? selectedComp.name : prev.customer
                      }));
                    }}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                  >
                    <option value="">-- Pilih Company --</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Department Master Data */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="departmentId" className="text-sm font-semibold text-on-background">
                    Department *
                  </label>
                  <select
                    id="departmentId"
                    name="departmentId"
                    required
                    disabled={!formData.companyId}
                    value={formData.departmentId}
                    onChange={(e) => {
                      const departmentId = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        departmentId,
                        businessOwnerId: ''
                      }));
                    }}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background disabled:bg-surface-container-low disabled:opacity-70"
                  >
                    <option value="">
                      {!formData.companyId ? '-- Pilih Company terlebih dahulu --' : '-- Pilih Department --'}
                    </option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Business Owner (PIC Client) */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="businessOwnerId" className="text-sm font-semibold text-on-background">
                    Business Owner (PIC Client)
                  </label>
                  <select
                    id="businessOwnerId"
                    name="businessOwnerId"
                    disabled={!formData.departmentId}
                    value={formData.businessOwnerId}
                    onChange={(e) => {
                      const businessOwnerId = e.target.value;
                      const selectedBo = businessOwners.find(b => b.id === businessOwnerId);
                      setFormData(prev => ({
                        ...prev,
                        businessOwnerId,
                        picClient: selectedBo ? selectedBo.name : prev.picClient
                      }));
                    }}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background disabled:bg-surface-container-low disabled:opacity-70"
                  >
                    <option value="">
                      {!formData.departmentId ? '-- Pilih Department terlebih dahulu --' : '-- Pilih Business Owner --'}
                    </option>
                    {businessOwners.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name} {b.title ? `(${b.title})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2" ref={picContainerRef}>
                  <label htmlFor="picInternal" className="text-sm font-semibold text-on-background">
                    PIC Internal
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary" />
                    <input
                      id="picInternal"
                      name="picInternal"
                      type="text"
                      value={formData.picInternal}
                      onChange={handleChange}
                      onFocus={() => setIsPicDropdownOpen(true)}
                      className="w-full pl-10 pr-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                      placeholder="Search or select internal PIC..."
                      autoComplete="off"
                    />

                    {isPicDropdownOpen && (
                      <div className="absolute z-50 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg">
                        {filteredPics.length > 0 ? (
                          filteredPics.map((member: any) => (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => {
                                setFormData(prev => ({ ...prev, picInternal: member.fullName }));
                                setIsPicDropdownOpen(false);
                              }}
                              className="w-full px-4 py-2 text-left text-sm hover:bg-surface-container-low text-on-surface transition-colors cursor-pointer"
                            >
                              <div className="font-medium">{member.fullName}</div>
                              <div className="text-xs text-secondary">{member.email}</div>
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-3 text-sm text-secondary text-center">
                            No active members found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="platform" className="text-sm font-semibold text-on-background">
                    Platform
                  </label>
                  <input
                    id="platform"
                    name="platform"
                    type="text"
                    disabled={selectedMasterId !== 'new' && selectedMasterId !== '' && selectedMasterId !== 'none'}
                    value={formData.platform}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background disabled:bg-surface-container-low disabled:opacity-80"
                    placeholder="e.g. Web & Mobile App"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label htmlFor="totalMandays" className="text-sm font-semibold text-on-background">Total Mandays (Plan)</label>
                    <span className="text-[10px] text-secondary font-medium">(Exclude Weekend & Libur)</span>
                  </div>
                  <input
                    id="totalMandays"
                    name="totalMandays"
                    type="number"
                    step="1"
                    min="0"
                    value={formData.totalMandays}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background font-semibold text-primary"
                    placeholder="e.g. 120"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="poId" className="text-sm font-semibold text-on-background">
                    Purchase Order
                  </label>
                  <select
                    id="poId"
                    name="poId"
                    value={formData.poId}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold"
                  >
                    <option value="">-- Select Purchase Order (Optional) --</option>
                    {purchaseOrders.map(po => (
                      <option key={po.id} value={po.id}>
                        {po.poNumber} {po.poName ? `- ${po.poName}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="description" className="text-sm font-semibold text-on-background">
                  Description
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  value={formData.description}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background resize-y"
                  placeholder="Detailed description of the project scope and goals..."
                />
              </div>
            </div>

            {/* Development Links & Metadata (Only when editing) */}
            {isEditing && (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-6">
                <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
                  <LinkIcon className="w-5 h-5 text-primary" />
                  <span>References & Links</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="repositoryLink" className="text-sm font-semibold text-on-background">Repository Link</label>
                    <input
                      id="repositoryLink"
                      name="repositoryLink"
                      type="url"
                      value={formData.repositoryLink}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                      placeholder="e.g. https://github.com/org/repo"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor="timelineLink" className="text-sm font-semibold text-on-background">External Timeline Link</label>
                    <input
                      id="timelineLink"
                      name="timelineLink"
                      type="url"
                      value={formData.timelineLink}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                      placeholder="e.g. https://trello.com/board"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="remarks" className="text-sm font-semibold text-on-background">Remarks</label>
                  <textarea
                    id="remarks"
                    name="remarks"
                    rows={2}
                    value={formData.remarks}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background resize-y"
                    placeholder="General remarks or notes..."
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar - Status, Dates, Progress */}
          <div className="flex flex-col gap-6">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-6">
              <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                <span>Timeline & Status</span>
              </h2>

              <div className="flex flex-col gap-5">
                {/* Status Options (Only on edit) */}
                {isEditing && (
                  <>
                    <div className="flex flex-col gap-2">
                      <label htmlFor="status" className="text-sm font-semibold text-on-background">Status</label>
                      <select
                        id="status"
                        name="status"
                        value={formData.status}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background font-semibold"
                      >
                        {STATUS_OPTIONS.map(status => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex justify-between items-center">
                        <label htmlFor="progressPct" className="text-sm font-semibold text-on-background">Progress ({formData.progressPct}%)</label>
                        <span className="text-[11px] text-secondary font-medium">(Otomatis dari Timeline)</span>
                      </div>
                      <input
                        id="progressPct"
                        name="progressPct"
                        type="range"
                        min="0"
                        max="100"
                        disabled
                        value={formData.progressPct}
                        className="w-full accent-primary h-2 bg-surface-container-high rounded-lg opacity-60 cursor-not-allowed"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor="timelineRemark" className="text-sm font-semibold text-on-background">Timeline Remark</label>
                      <input
                        id="timelineRemark"
                        name="timelineRemark"
                        type="text"
                        value={formData.timelineRemark}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                        placeholder="e.g. On Track, Behind Schedule"
                      />
                    </div>
                  </>
                )}

                {/* Date Inputs */}
                <div className="border-t border-outline-variant pt-4 flex flex-col gap-4">
                  <h3 className="text-sm font-bold text-secondary uppercase tracking-wider">Planned Schedule</h3>

                  <div className="flex flex-col gap-2">
                    <label htmlFor="startDate" className="text-sm font-semibold text-on-background flex items-center justify-between">
                      <span>Start Date</span>
                      {startHoliday && (
                        <span className="text-[11px] font-bold text-red-600 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">
                          Libur: {startHoliday.name}
                        </span>
                      )}
                    </label>
                    <input
                      id="startDate"
                      name="startDate"
                      type="date"
                      value={formData.startDate}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 bg-background transition-all ${
                        startHoliday
                          ? 'border-red-500/60 focus:ring-red-500/20 focus:border-red-500'
                          : 'border-outline-variant focus:ring-primary/20 focus:border-primary'
                      }`}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor="endDate" className="text-sm font-semibold text-on-background flex items-center justify-between">
                      <span>End Date</span>
                      {endHoliday && (
                        <span className="text-[11px] font-bold text-red-600 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">
                          Libur: {endHoliday.name}
                        </span>
                      )}
                    </label>
                    <input
                      id="endDate"
                      name="endDate"
                      type="date"
                      value={formData.endDate}
                      min={formData.startDate || undefined}
                      onChange={handleChange}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 bg-background transition-all ${
                        endHoliday
                          ? 'border-red-500/60 focus:ring-red-500/20 focus:border-red-500'
                          : 'border-outline-variant focus:ring-primary/20 focus:border-primary'
                      }`}
                    />
                  </div>

                  {/* Duration (Hari Kalender) - Disabled */}
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <label htmlFor="duration" className="text-sm font-semibold text-on-background">Durasi (Hari Kalender)</label>
                      <span className="text-[10px] text-secondary font-medium">(Otomatis dari Tanggal)</span>
                    </div>
                    <input
                      id="duration"
                      name="duration"
                      type="number"
                      disabled
                      value={formData.duration}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm bg-surface-container-high/50 text-secondary cursor-not-allowed focus:outline-none"
                      placeholder="Otomatis"
                    />
                  </div>

                  {/* Status Penagihan Checklist */}
                  <div className="border-t border-outline-variant pt-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-secondary uppercase tracking-wider">Status Penagihan</h3>
                      {formData.isBilled ? (
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                          Ditagih
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                          Belum Ditagih
                        </span>
                      )}
                    </div>
                    <label className="flex items-center gap-3 p-3 bg-surface-container-low border border-outline-variant rounded-xl cursor-pointer hover:bg-surface-container transition-colors">
                      <input
                        type="checkbox"
                        name="isBilled"
                        checked={formData.isBilled}
                        onChange={(e) => setFormData(prev => ({ ...prev, isBilled: e.target.checked }))}
                        className="w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant cursor-pointer accent-primary"
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-on-background">Sudah Ditagih</span>
                        <span className="text-xs text-secondary">Tandai jika project ini sudah ditagihkan ke klien</span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Audit Information */}
        {isEditing && project && (
          <AuditInfo
            createdBy={(project as any).createdBy}
            createdAt={(project as any).createdAt}
            updatedBy={(project as any).updatedBy}
            updatedAt={(project as any).updatedAt}
          />
        )}

        {/* Submit Actions */}
        <div className="flex justify-end gap-4 bg-surface-container-lowest border border-outline-variant rounded-xl p-4 shadow-sm">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="px-6 py-2.5 border border-outline-variant text-on-surface-variant rounded-lg hover:bg-surface-container-low transition-colors text-sm font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary text-on-primary rounded-lg hover:bg-primary/90 transition-colors text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isEditing ? 'Save Changes' : 'Create Project'}</span>
          </button>
        </div>
      </form>

      {/* Confirm Dialog for Project Delete */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Hapus Project?"
        message={`Apakah Anda yakin ingin menghapus project "${project?.name || ''}" (${project?.projectCode || ''})? Seluruh data aktivitas dan alokasi member akan dibersihkan.`}
        confirmText="Ya, Hapus Project"
        cancelText="Batal"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
