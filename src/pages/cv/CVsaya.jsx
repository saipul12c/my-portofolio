import React from 'react';
import { motion } from 'framer-motion';
import { Header } from './components/Header';
import {
  ProfessionalSummary,
  Specializations,
  WorkExperience,
  FeaturedProjects,
  ClientCollaborations,
  TechnicalSkills,
  Education,
  Languages,
  Certifications,
  VisualPortfolio,
  HobbiesInterests,
  AdditionalInfo
} from './components/Sections';
import { useCopyToClipboard } from './hooks/useCopyToClipboard';
import projectsData from '../../data/projects.json';
import softSkillsData from '../../data/skills/softskills.json';
import testimonialsData from '../../data/testimoni/testimonials.json';
import certificatesData from '../../data/sertif/certificates.json';
import dataBahasa from '../../data/bahasa/data.json';
import educationData from '../../data/pendidikan/data.json';
import SEO from '../../components/SEO';

const CVsaya = () => {
  const { isCopied, copyEmail } = useCopyToClipboard();

  // Ambil data dari JSON files
  const { projects } = projectsData;
  const { skills } = softSkillsData;
  const testimonials = testimonialsData;
  const { certificates } = certificatesData;

  // Professional & Soft skills dari softskills.json
  const professionalSkills = (skills || [])
    .filter(skill => skill.category === "Professional Skill")
    .map(skill => ({
      id: skill.id,
      name: skill.name,
      level: skill.experience,
      icon: '⚡'
    }));

  const softSkills = (skills || [])
    .filter(skill => skill.category === "Soft Skill")
    .map(skill => ({
      id: skill.id,
      name: skill.name,
      level: skill.experience,
      icon: '✨'
    }));

  const metrics = [
    { label: 'Projects Completed', value: `${projects.length}+`, icon: '🚀', link: '/projects' },
    { label: 'Years Experience', value: '3+', icon: '💼' },
    { label: 'Happy Clients', value: `${testimonials.length}+`, icon: '😊', link: '/testimoni' },
    { label: 'Certificates', value: `${certificates.length}+`, icon: '📜', link: '/certificates' }
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900/20 to-slate-900 py-8 px-4 sm:px-6 lg:px-8">
      <SEO
        title="CV Digital Interaktif"
        description="Curriculum Vitae interaktif Muhammad Syaiful Mukmin: ringkasan profesional, spesialisasi, pengalaman, proyek, kolaborasi, pendidikan, dan sertifikasi."
        keywords="CV, Curriculum Vitae, Resume, Syaiful Mukmin"
        canonicalPath="/cv-saya"
      />
      <div className="max-w-7xl mx-auto">
        <Header isCopied={isCopied} copyEmail={copyEmail} metrics={metrics} />

        {/* Main Content */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 lg:grid-cols-3 gap-8"
        >
          {/* Left Column - Main Content */}
          <div className="lg:col-span-2 space-y-8">
            <ProfessionalSummary />
            <Specializations />
            <WorkExperience />
            <FeaturedProjects projects={projects} />
            <ClientCollaborations />
          </div>

          {/* Right Column - Sidebar */}
          <div className="space-y-8">
            <TechnicalSkills skills={professionalSkills} softSkills={softSkills} />
            <Education data={educationData} />
            <Languages data={dataBahasa} />
            <Certifications certificates={certificates} />
            <VisualPortfolio />
            <HobbiesInterests />
            <AdditionalInfo />
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default CVsaya;